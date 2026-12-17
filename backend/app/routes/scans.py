from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional
from flask import Blueprint, request, jsonify
from flask_jwt_extended import verify_jwt_in_request
from marshmallow import ValidationError
from ..models import db, User, Scan, Detection, DetectionRule
from ..utils.validators import UrlScanSchema, SnippetScanSchema
from ..utils.decorators import get_current_user_obj
from ..services.ssrf_validator import validate_url_for_ssrf
from ..services.scraper import fetch_and_extract_webpage, parse_page_content, ScraperError
from ..services.detection_engine import detect_dark_patterns
from ..services.price_comparator import compare_product_prices
from ..services.risk_calculator import calculate_risk_profile
from ..services.audit_service import log_activity, log_security_event

scans_bp = Blueprint("scans", __name__, url_prefix="/api/scans")

url_scan_schema = UrlScanSchema()
snippet_scan_schema = SnippetScanSchema()

def authenticate_request() -> Optional[User]:
    """Authenticates request via JWT or X-API-Key header (for extension)."""
    # 1. Try API Key header
    api_key = request.headers.get("X-API-Key")
    if api_key:
        user = User.query.filter_by(api_key=api_key, is_active=True).first()

        if user:
            return user

    # 2. Try JWT token
    try:
        verify_jwt_in_request()
        return get_current_user_obj()
    except Exception:
        return None


def _safe_confidence(value) -> float:
    try:
        return float(value) if value not in (None, "") else 0.85
    except (ValueError, TypeError):
        return 0.85


def _persist_scan_results(scan: Scan, extracted: dict, source_url: str) -> dict:
    """Runs detection, price comparison, risk calculation, and persists Scan + Detection rows."""
    db_rules = DetectionRule.query.filter_by(is_active=True).all()
    custom_rules = [r.to_dict() for r in db_rules]

    detections_data = detect_dark_patterns(extracted, custom_rules=custom_rules)
    pricing_data = extracted.get("pricing_data") or {}
    price_comparison = compare_product_prices(
        title=extracted.get("title") or "",
        selling_price=pricing_data.get("selling_price"),
        source_url=source_url,
    )
    risk_profile = calculate_risk_profile(
        detections_data,
        price_comparison=price_comparison,
        pricing_data=pricing_data,
    )

    scan.risk_score = risk_profile["risk_score"]
    scan.risk_level = risk_profile["risk_level"]
    scan.total_detections = len(detections_data)
    scan.status = "completed"
    scan.completed_at = datetime.now(timezone.utc)
    scan.meta_data = {
        "pricing_data": pricing_data,
        "price_comparison": price_comparison,
        "pillar_status": risk_profile.get("pillar_status"),
        "real_time_warnings": risk_profile.get("real_time_warnings", []),
        "stock_elements": extracted.get("stock_elements", []),
        "timer_elements": extracted.get("timer_elements", []),
        "review_snippets": extracted.get("review_snippets", []),
        "located_segments": extracted.get("located_segments", [])[:100],
        "interactive_elements": extracted.get("interactive_elements", [])[:50],
    }

    for d in detections_data:
        detection_obj = Detection(
            scan_id=scan.id,
            pattern_category=str(d.get("pattern_category") or "Dark Pattern")[:64],
            suspicious_text=str(d.get("suspicious_text") or "")[:2000],
            evidence=str(d.get("evidence") or "")[:2000],
            explanation=str(d.get("explanation") or "")[:2000],
            confidence_score=_safe_confidence(d.get("confidence_score")),
            severity=str(d.get("severity") or "medium")[:20],
            source_webpage=str(source_url or "")[:2000],
            dom_selector=str(d.get("dom_selector") or "")[:250],
            page_location=str(d.get("page_location") or "Webpage Element")[:250],
            mitigation_advice=str(d.get("mitigation_advice") or "Review terms before confirming.")[:2000],
            detection_rule_code=str(d.get("detection_rule_code") or "RULE_CUSTOM")[:64],
        )
        db.session.add(detection_obj)

    db.session.commit()
    return risk_profile

@scans_bp.route("", methods=["POST"])
def create_url_scan():
    """
    Initiates an automated scan of a target URL.
    Enforces SSRF prevention, safe page extraction, rule-based detection,
    and calculates risk scores.
    """
    user = authenticate_request()
    if not user:
        return jsonify({"error": "Unauthorized: Authentication required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = url_scan_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    target_url = validated["target_url"].strip()
    scan_type = validated.get("scan_type", "url")

    # 1. Pre-flight SSRF Validation
    is_safe, ssrf_reason, resolved_ips = validate_url_for_ssrf(target_url)
    if not is_safe:
        log_security_event(
            event_type="ssrf_blocked",
            severity="critical",
            user_id=user.id,
            target_endpoint="/api/scans",
            payload_sample=f"Target URL: {target_url[:200]} | Reason: {ssrf_reason}",
            mitigation_applied="Scan rejected before network connection"
        )
        return jsonify({
            "error": "Security validation blocked destination",
            "reason": ssrf_reason,
            "status_code": 400
        }), 400

    # 2. Create pending Scan record
    scan = Scan(
        user_id=user.id,
        target_url=target_url,
        scan_type=scan_type,
        status="processing"
    )
    db.session.add(scan)
    db.session.commit()

    try:
        # 3. Safely fetch and extract page content
        extracted = fetch_and_extract_webpage(target_url)
        scan.page_title = str(extracted.get("title") or "Untitled Page")[:500]

        # 4-8. Detect, benchmark, score, and persist
        risk_profile = _persist_scan_results(scan, extracted, target_url)
        log_activity("scan_completed", user_id=user.id, details=f"Scan #{scan.id} completed ({scan.total_detections} detections, score {scan.risk_score})")

        response_dict = scan.to_dict(include_detections=True)
        response_dict["risk_profile"] = risk_profile
        return jsonify(response_dict), 201

    except ScraperError as se:
        scan.status = "failed"
        scan.error_message = str(se)
        db.session.commit()
        log_security_event(
            event_type="scan_scraper_error",
            severity="warning",
            user_id=user.id,
            payload_sample=f"URL: {target_url[:150]} | Error: {str(se)}",
            mitigation_applied="Scan marked as failed"
        )
        return jsonify({
            "error": "Failed to scrape target website",
            "details": str(se),
            "scan_id": scan.id
        }), 422
    except Exception as e:
        scan.status = "failed"
        scan.error_message = "Internal scanner error occurred while analyzing target"
        db.session.commit()
        return jsonify({
            "error": "Scanner encountered unexpected error",
            "scan_id": scan.id
        }), 500


@scans_bp.route("/snippet", methods=["POST"])
def scan_html_snippet():
    """
    Scans directly supplied HTML or text content (used for browser extension DOM dumps
    or offline analysis without server outbound requests).
    """
    user = authenticate_request()
    if not user:
        return jsonify({"error": "Unauthorized: Authentication required"}), 401

    data = request.get_json(silent=True) or {}
    try:
        validated = snippet_scan_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    html_content = validated["html_content"]
    page_title = validated.get("page_title", "HTML Snippet Scan")
    source_url = validated.get("source_url", "https://client-snippet.local")

    scan = Scan(
        user_id=user.id,
        target_url=source_url,
        scan_type="dom_snippet",
        page_title=page_title,
        status="processing"
    )
    db.session.add(scan)
    db.session.commit()

    try:
        extracted = parse_page_content(html_content, source_url=source_url)
        if not scan.page_title or scan.page_title == "Direct HTML Snippet Scan":
            scan.page_title = str(extracted.get("title") or "HTML Snippet Scan")[:500]

        risk_profile = _persist_scan_results(scan, extracted, source_url)
        log_activity("snippet_scan_completed", user_id=user.id, details=f"Snippet scan #{scan.id} completed ({scan.total_detections} detections)")

        res = scan.to_dict(include_detections=True)
        res["risk_profile"] = risk_profile
        return jsonify(res), 201

    except Exception as e:
        scan.status = "failed"
        scan.error_message = "Failed to analyze HTML snippet"
        db.session.commit()
        return jsonify({"error": "Failed to analyze snippet", "details": str(e)}), 500


@scans_bp.route("", methods=["GET"])
def list_scans():
    """
    Lists scans belonging strictly to the authenticated user (Anti-IDOR Control 5).
    Admins can optionally supply ?all=true to view all scans.
    """
    user = authenticate_request()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    view_all = request.args.get("all", "false").lower() == "true" and user.role == "admin"
    try:
        page = max(1, int(request.args.get("page", 1)))
    except (ValueError, TypeError):
        page = 1

    try:
        per_page = min(100, max(1, int(request.args.get("per_page", 20))))
    except (ValueError, TypeError):
        per_page = 20

    search = request.args.get("q", "").strip()


    # Base query: non-admins are ALWAYS restricted to their own scans
    query = Scan.query if view_all else Scan.query.filter_by(user_id=user.id)

    if search:
        query = query.filter(
            (Scan.target_url.ilike(f"%{search}%")) | (Scan.page_title.ilike(f"%{search}%"))
        )

    pagination = query.order_by(Scan.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        "scans": [s.to_dict(include_detections=False) for s in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page,
    }), 200


@scans_bp.route("/<int:scan_id>", methods=["GET"])
def get_scan(scan_id: int):
    """
    Fetches full scan details and detections.
    Enforces strict IDOR protection: only the owner or an admin can access.
    """
    user = authenticate_request()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    # Ownership check
    scan = db.session.get(Scan, scan_id)
    if not scan:
        return jsonify({"error": "Scan not found"}), 404

    if scan.user_id != user.id and user.role != "admin":
        log_security_event(
            event_type="idor_access_blocked",
            severity="high",
            user_id=user.id,
            target_endpoint=f"/api/scans/{scan_id}",
            payload_sample=f"User {user.id} attempted to view Scan {scan_id} belonging to User {scan.user_id}",
            mitigation_applied="Rejected with 403 Forbidden"
        )
        return jsonify({"error": "Forbidden: You do not have permission to access this scan"}), 403

    detections_list = [d.to_dict() for d in scan.detections]
    meta = scan.meta_data or {}
    price_comp = meta.get("price_comparison")
    if not price_comp:
        price_comp = compare_product_prices(scan.page_title or "", None, scan.target_url or "")

    risk_profile = calculate_risk_profile(
        detections_list,
        price_comparison=price_comp,
        pricing_data=meta.get("pricing_data")
    )

    result = scan.to_dict(include_detections=True)
    if not result.get("price_comparison"):
        result["price_comparison"] = price_comp
    if not result.get("pillar_status"):
        result["pillar_status"] = risk_profile.get("pillar_status")
    if not result.get("real_time_warnings"):
        result["real_time_warnings"] = risk_profile.get("real_time_warnings", [])
    result["risk_profile"] = risk_profile
    return jsonify(result), 200


@scans_bp.route("/<int:scan_id>", methods=["DELETE"])
def delete_scan(scan_id: int):
    """Deletes a scan. Strict IDOR protection."""
    user = authenticate_request()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    scan = db.session.get(Scan, scan_id)
    if not scan:
        return jsonify({"error": "Scan not found"}), 404

    if scan.user_id != user.id and user.role != "admin":
        log_security_event(
            event_type="idor_delete_blocked",
            severity="high",
            user_id=user.id,
            target_endpoint=f"/api/scans/{scan_id}",
            mitigation_applied="Rejected with 403 Forbidden"
        )
        return jsonify({"error": "Forbidden: You do not own this scan"}), 403

    db.session.delete(scan)
    db.session.commit()
    log_activity("scan_deleted", user_id=user.id, details=f"Deleted scan #{scan_id}")

    return jsonify({"message": f"Scan #{scan_id} successfully deleted"}), 200
