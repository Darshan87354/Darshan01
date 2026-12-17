from __future__ import annotations
import json
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from marshmallow import Schema, fields, validate, ValidationError
from ..models import db, User, Scan, Detection, DetectionRule, WebhookSubscription
from ..utils.decorators import get_current_user_obj
from ..services.ssrf_validator import validate_url_for_ssrf
from ..services.scraper import fetch_and_extract_webpage, parse_page_content, ScraperError
from ..services.detection_engine import detect_dark_patterns, CATEGORIES, FOUR_CORE_CATEGORIES
from ..services.price_comparator import compare_product_prices
from ..services.risk_calculator import calculate_risk_profile
from ..services.webhook_service import (
    sign_webhook_payload,
    verify_webhook_signature,
    dispatch_webhook_event,
)
from ..services.audit_service import log_activity, log_security_event
from flask_jwt_extended import verify_jwt_in_request

developer_bp = Blueprint("developer", __name__, url_prefix="/api/v1")


class AnalyzeUrlSchema(Schema):
    url = fields.Url(required=True, schemes={"http", "https"}, error_messages={"invalid": "Valid http/https URL is required"})
    persist = fields.Boolean(load_default=True)


class AnalyzeHtmlSchema(Schema):
    html_content = fields.Str(required=True, validate=validate.Length(min=1, max=350000))
    page_title = fields.Str(load_default="Developer API HTML Audit", validate=validate.Length(max=250))
    source_url = fields.Str(load_default="https://api-client.local", validate=validate.Length(max=1000))
    persist = fields.Boolean(load_default=False)


class BatchAnalyzeSchema(Schema):
    urls = fields.List(
        fields.Url(schemes={"http", "https"}),
        required=True,
        validate=validate.Length(min=1, max=5),
    )


class WebhookCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    target_url = fields.Url(required=True, schemes={"http", "https"})
    events = fields.List(fields.Str(), load_default=["scan.completed", "risk.high"])


analyze_url_schema = AnalyzeUrlSchema()
analyze_html_schema = AnalyzeHtmlSchema()
batch_analyze_schema = BatchAnalyzeSchema()
webhook_create_schema = WebhookCreateSchema()


def _authenticate_api_caller() -> User | None:
    """Authenticates via X-API-Key header or JWT Bearer token."""
    api_key = request.headers.get("X-API-Key")
    if api_key:
        user = User.query.filter_by(api_key=api_key, is_active=True).first()
        if user:
            return user

    try:
        verify_jwt_in_request()
        return get_current_user_obj()
    except Exception:
        return None


def _run_analysis_pipeline(extracted: dict, target_url: str, user: User, persist: bool = True, scan_type: str = "api_v1") -> dict:
    db_rules = DetectionRule.query.filter_by(is_active=True).all()
    custom_rules = [r.to_dict() for r in db_rules]

    detections_data = detect_dark_patterns(extracted, custom_rules=custom_rules)
    price_comparison = compare_product_prices(
        title=extracted.get("title", ""),
        selling_price=extracted.get("pricing_data", {}).get("selling_price"),
        source_url=target_url,
    )
    risk_profile = calculate_risk_profile(
        detections_data,
        price_comparison=price_comparison,
        pricing_data=extracted.get("pricing_data"),
    )

    scan_id = None
    if persist:
        scan = Scan(
            user_id=user.id,
            target_url=target_url[:2000],
            scan_type=scan_type,
            page_title=(extracted.get("title") or "API Audit")[:500],
            status="completed",
            risk_score=risk_profile["risk_score"],
            risk_level=risk_profile["risk_level"],
            total_detections=len(detections_data),
            completed_at=datetime.now(timezone.utc),
            meta_data={
                "pricing_data": extracted.get("pricing_data"),
                "price_comparison": price_comparison,
                "pillar_status": risk_profile.get("pillar_status"),
                "real_time_warnings": risk_profile.get("real_time_warnings", []),
                "stock_elements": extracted.get("stock_elements", []),
                "timer_elements": extracted.get("timer_elements", []),
                "review_snippets": extracted.get("review_snippets", []),
                "located_segments": extracted.get("located_segments", [])[:100],
                "interactive_elements": extracted.get("interactive_elements", [])[:50],
            },
        )
        db.session.add(scan)
        db.session.commit()
        scan_id = scan.id

        for d in detections_data:
            db.session.add(Detection(
                scan_id=scan.id,
                pattern_category=d.get("pattern_category") or "Dark Pattern",
                suspicious_text=(d.get("suspicious_text") or "")[:2000],
                evidence=(d.get("evidence") or "")[:2000],
                explanation=(d.get("explanation") or "")[:2000],
                confidence_score=float(d.get("confidence_score") or 0.85),
                severity=d.get("severity") or "medium",
                source_webpage=target_url[:2000],
                dom_selector=(d.get("dom_selector") or "")[:250],
                page_location=(d.get("page_location") or "Webpage Element")[:250],
                mitigation_advice=(d.get("mitigation_advice") or "")[:2000],
                detection_rule_code=d.get("detection_rule_code") or "RULE_CUSTOM",
            ))
        db.session.commit()

    result_payload = {
        "scan_id": scan_id,
        "target_url": target_url,
        "page_title": extracted.get("title"),
        "risk_score": risk_profile["risk_score"],
        "risk_level": risk_profile["risk_level"],
        "total_detections": len(detections_data),
        "four_category_breakdown": risk_profile["four_category_breakdown"],
        "pillar_status": risk_profile["pillar_status"],
        "price_comparison": price_comparison,
        "real_time_warnings": risk_profile["real_time_warnings"],
        "detections": detections_data,
        "audited_at": datetime.now(timezone.utc).isoformat(),
    }

    # Trigger webhook events asynchronously/best-effort
    if persist:
        dispatch_webhook_event(user.id, "scan.completed", {
            "scan_id": scan_id,
            "target_url": target_url,
            "risk_score": risk_profile["risk_score"],
            "risk_level": risk_profile["risk_level"],
            "total_detections": len(detections_data),
        })
        if risk_profile["risk_level"] in ("high", "critical"):
            dispatch_webhook_event(user.id, "risk.high", {
                "scan_id": scan_id,
                "target_url": target_url,
                "risk_score": risk_profile["risk_score"],
                "risk_level": risk_profile["risk_level"],
            })

    return result_payload


@developer_bp.route("/openapi.json", methods=["GET"])
def get_openapi_spec():
    """Public OpenAPI 3.0 specification for NudgeShield Developer API v1."""
    spec = {
        "openapi": "3.0.3",
        "info": {
            "title": "NudgeShield Developer API",
            "version": "1.0.0",
            "description": "Programmatic dark-pattern detection, evidence extraction, price benchmarking, and webhook notification API.",
        },
        "servers": [{"url": "/api/v1", "description": "Developer API v1"}],
        "components": {
            "securitySchemes": {
                "ApiKeyAuth": {"type": "apiKey", "in": "header", "name": "X-API-Key"},
                "BearerAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"},
            }
        },
        "security": [{"ApiKeyAuth": []}, {"BearerAuth": []}],
        "paths": {
            "/developer/info": {
                "get": {"summary": "Inspect API caller capabilities and rate limits", "responses": {"200": {"description": "API metadata"}}}
            },
            "/analyze/url": {
                "post": {
                    "summary": "Audit a live URL with SSRF protection and 4/13-category detection",
                    "requestBody": {"required": True, "content": {"application/json": {"schema": {"type": "object", "properties": {"url": {"type": "string"}, "persist": {"type": "boolean"}}, "required": ["url"]}}}},
                    "responses": {"200": {"description": "Structured audit findings"}},
                }
            },
            "/analyze/html": {
                "post": {
                    "summary": "Audit raw HTML markup or sanitized DOM content",
                    "requestBody": {"required": True, "content": {"application/json": {"schema": {"type": "object", "properties": {"html_content": {"type": "string"}, "page_title": {"type": "string"}, "source_url": {"type": "string"}, "persist": {"type": "boolean"}}, "required": ["html_content"]}}}},
                    "responses": {"200": {"description": "Structured audit findings"}},
                }
            },
            "/analyze/batch": {
                "post": {
                    "summary": "Batch analyze up to 5 URLs in a single call",
                    "requestBody": {"required": True, "content": {"application/json": {"schema": {"type": "object", "properties": {"urls": {"type": "array", "items": {"type": "string"}}}, "required": ["urls"]}}}},
                    "responses": {"200": {"description": "Per-URL batch results"}},
                }
            },
            "/webhooks": {
                "get": {"summary": "List registered HMAC-signed webhook subscriptions", "responses": {"200": {"description": "Webhook list"}}},
                "post": {"summary": "Register an SSRF-validated HMAC-SHA256 webhook", "responses": {"201": {"description": "Created webhook with signing secret"}}},
            },
        },
    }
    return jsonify(spec), 200


@developer_bp.route("/developer/info", methods=["GET"])
def developer_info():
    """Returns developer API capability details and active key status."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized: Valid X-API-Key or Bearer JWT required"}), 401

    webhook_count = WebhookSubscription.query.filter_by(user_id=user.id).count()
    masked_key = f"{user.api_key[:8]}...{user.api_key[-4:]}" if user.api_key else None

    return jsonify({
        "api_version": "1.0.0",
        "authenticated_as": user.username,
        "role": user.role,
        "api_key_preview": masked_key,
        "active_webhooks": webhook_count,
        "rate_limit": "120 requests/minute",
        "four_core_categories": list(FOUR_CORE_CATEGORIES.keys()),
        "ccpa_categories": CATEGORIES,
        "endpoints": {
            "analyze_url": "/api/v1/analyze/url",
            "analyze_html": "/api/v1/analyze/html",
            "analyze_batch": "/api/v1/analyze/batch",
            "webhooks": "/api/v1/webhooks",
            "openapi_spec": "/api/v1/openapi.json",
        },
    }), 200


@developer_bp.route("/analyze/url", methods=["POST"])
def api_analyze_url():
    """Programmatic URL scanner endpoint for external developer integrations."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized: Valid X-API-Key or Bearer JWT required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = analyze_url_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    target_url = validated["url"].strip()
    persist = validated.get("persist", True)

    is_safe, reason, _ = validate_url_for_ssrf(target_url)
    if not is_safe:
        log_security_event(
            event_type="api_ssrf_blocked",
            severity="critical",
            user_id=user.id,
            target_endpoint="/api/v1/analyze/url",
            payload_sample=f"URL: {target_url[:150]} | Reason: {reason}",
            mitigation_applied="Blocked via Developer API SSRF Shield",
        )
        return jsonify({"error": "Security validation blocked destination", "reason": reason}), 400

    try:
        extracted = fetch_and_extract_webpage(target_url)
        result = _run_analysis_pipeline(extracted, target_url, user, persist=persist, scan_type="api_v1")
        log_activity("developer_api_url_scan", user_id=user.id, details=f"API v1 URL scan for {target_url[:120]}")
        return jsonify(result), 200
    except ScraperError as se:
        return jsonify({"error": "Failed to fetch target URL", "details": str(se)}), 422


@developer_bp.route("/analyze/html", methods=["POST"])
def api_analyze_html():
    """Programmatic HTML/DOM snippet analyzer endpoint for external integrations."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized: Valid X-API-Key or Bearer JWT required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = analyze_html_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    extracted = parse_page_content(validated["html_content"], source_url=validated["source_url"])
    if validated.get("page_title"):
        extracted["title"] = validated["page_title"]

    result = _run_analysis_pipeline(
        extracted,
        validated["source_url"],
        user,
        persist=validated.get("persist", False),
        scan_type="api_v1_html",
    )
    log_activity("developer_api_html_scan", user_id=user.id, details="API v1 HTML snippet scan completed")
    return jsonify(result), 200


@developer_bp.route("/analyze/batch", methods=["POST"])
def api_analyze_batch():
    """Batch URL analyzer (max 5 URLs) enforcing SSRF Shield per destination."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized: Valid X-API-Key or Bearer JWT required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = batch_analyze_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    batch_results = []
    for target_url in validated["urls"]:
        is_safe, reason, _ = validate_url_for_ssrf(target_url)
        if not is_safe:
            batch_results.append({"url": target_url, "status": "blocked", "error": reason})
            continue
        try:
            extracted = fetch_and_extract_webpage(target_url)
            res = _run_analysis_pipeline(extracted, target_url, user, persist=True, scan_type="api_v1_batch")
            batch_results.append({"url": target_url, "status": "completed", "result": res})
        except ScraperError as se:
            batch_results.append({"url": target_url, "status": "failed", "error": str(se)})

    return jsonify({"count": len(batch_results), "results": batch_results}), 200


@developer_bp.route("/webhooks", methods=["GET"])
def list_webhooks():
    """Lists webhook subscriptions owned by the authenticated developer."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    subs = WebhookSubscription.query.filter_by(user_id=user.id).order_by(WebhookSubscription.created_at.desc()).all()
    return jsonify({"webhooks": [s.to_dict(include_secret=False) for s in subs]}), 200


@developer_bp.route("/webhooks", methods=["POST"])
def create_webhook():
    """Creates a new HMAC-SHA256 webhook subscription after SSRF verification."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = webhook_create_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    target_url = validated["target_url"].strip()
    is_safe, reason, _ = validate_url_for_ssrf(target_url)
    if not is_safe:
        log_security_event(
            event_type="webhook_ssrf_blocked",
            severity="high",
            user_id=user.id,
            target_endpoint="/api/v1/webhooks",
            payload_sample=f"Webhook target: {target_url[:150]} | Reason: {reason}",
            mitigation_applied="Blocked private/internal webhook registration",
        )
        return jsonify({"error": "Webhook target blocked by SSRF shield", "reason": reason}), 400

    sub = WebhookSubscription(
        user_id=user.id,
        name=validated["name"].strip(),
        target_url=target_url,
        secret_token=WebhookSubscription.generate_secret(),
        events=",".join(validated.get("events") or ["scan.completed"]),
        is_active=True,
    )
    db.session.add(sub)
    db.session.commit()

    log_activity("webhook_registered", user_id=user.id, details=f"Registered webhook #{sub.id} ({sub.name})")
    return jsonify({
        "message": "Webhook subscription created. Save the signing secret safely.",
        "webhook": sub.to_dict(include_secret=True),
    }), 201


@developer_bp.route("/webhooks/<int:webhook_id>", methods=["DELETE"])
def delete_webhook(webhook_id: int):
    """Deletes a webhook subscription owned by the caller (Anti-IDOR)."""
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    sub = db.session.get(WebhookSubscription, webhook_id)
    if not sub:
        return jsonify({"error": "Webhook not found"}), 404
    if sub.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Forbidden: You do not own this webhook"}), 403

    db.session.delete(sub)
    db.session.commit()
    return jsonify({"message": f"Webhook #{webhook_id} deleted"}), 200


@developer_bp.route("/webhooks/<int:webhook_id>/verify-signature", methods=["POST"])
def verify_webhook_sig_endpoint(webhook_id: int):
    """
    Diagnostic endpoint to validate HMAC-SHA256 webhook signature calculation
    for external integration testing (Security Control 17).
    """
    user = _authenticate_api_caller()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    sub = db.session.get(WebhookSubscription, webhook_id)
    if not sub:
        return jsonify({"error": "Webhook not found"}), 404
    if sub.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Forbidden"}), 403

    data = request.get_json(silent=True) or {}
    sample_payload = data.get("payload")
    provided_signature = data.get("signature", "")

    if isinstance(sample_payload, dict):
        raw_bytes = json.dumps(sample_payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    else:
        raw_bytes = str(sample_payload or "{}").encode("utf-8")

    expected_signature = sign_webhook_payload(raw_bytes, sub.secret_token)
    is_valid = verify_webhook_signature(raw_bytes, sub.secret_token, provided_signature)

    return jsonify({
        "valid": is_valid,
        "expected_signature_example": expected_signature,
        "algorithm": "HMAC-SHA256",
        "header_name": "X-NudgeShield-Signature",
    }), 200
