import os
import urllib.parse
from datetime import datetime, timezone
from collections import defaultdict
from flask import Blueprint, request, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required
from ..models import Scan, Detection
from ..utils.decorators import get_current_user_obj
from ..services.detection_engine import FOUR_CORE_CATEGORIES, get_core_category
from ..services.report_generator import generate_analytics_pdf_report
from ..services.audit_service import log_activity

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


def _build_analytics_payload(user, scope: str = "personal") -> dict:
    """Computes aggregated analytics strictly scoped to user (unless admin requests scope=all)."""
    use_all = (scope == "all" and user.role == "admin")
    scans_query = Scan.query if use_all else Scan.query.filter_by(user_id=user.id)
    scans = scans_query.order_by(Scan.created_at.asc()).all()

    total_scans = len(scans)
    total_detections = sum(s.total_detections or 0 for s in scans)
    avg_risk_score = round(sum(s.risk_score or 0.0 for s in scans) / total_scans, 1) if total_scans else 0.0
    high_risk_count = sum(1 for s in scans if (s.risk_level or "").lower() in ("high", "critical"))
    clean_count = sum(1 for s in scans if (s.risk_level or "").lower() == "safe")

    risk_distribution = {"safe": 0, "low": 0, "medium": 0, "high": 0, "critical": 0}
    four_category_counts = {k: 0 for k in FOUR_CORE_CATEGORIES.keys()}
    category_counts = defaultdict(int)
    timeline_map = defaultdict(lambda: {"date": "", "scans": 0, "risk_sum": 0.0, "detections": 0})
    domain_map = defaultdict(lambda: {"domain": "", "scan_count": 0, "risk_sum": 0.0, "max_risk": 0.0, "total_detections": 0})

    for s in scans:
        lvl = (s.risk_level or "safe").lower()
        if lvl in risk_distribution:
            risk_distribution[lvl] += 1

        # Timeline grouping by YYYY-MM-DD
        date_str = s.created_at.strftime("%Y-%m-%d") if s.created_at else datetime.now(timezone.utc).strftime("%Y-%m-%d")
        t_entry = timeline_map[date_str]
        t_entry["date"] = date_str
        t_entry["scans"] += 1
        t_entry["risk_sum"] += float(s.risk_score or 0.0)
        t_entry["detections"] += int(s.total_detections or 0)

        # Domain extraction
        domain = "DOM Snippet / Local"
        if s.target_url:
            try:
                parsed = urllib.parse.urlsplit(s.target_url)
                if parsed.hostname:
                    domain = parsed.hostname.lower()
            except Exception:
                pass
        d_entry = domain_map[domain]
        d_entry["domain"] = domain
        d_entry["scan_count"] += 1
        d_entry["risk_sum"] += float(s.risk_score or 0.0)
        d_entry["max_risk"] = max(d_entry["max_risk"], float(s.risk_score or 0.0))
        d_entry["total_detections"] += int(s.total_detections or 0)

        for det in s.detections:
            cat = det.pattern_category or "Unknown"
            category_counts[cat] += 1
            core = get_core_category(cat)
            four_category_counts[core] = four_category_counts.get(core, 0) + 1

    timeline = []
    for date_key in sorted(timeline_map.keys())[-14:]:
        item = timeline_map[date_key]
        timeline.append({
            "date": item["date"],
            "scans": item["scans"],
            "avg_risk_score": round(item["risk_sum"] / item["scans"], 1) if item["scans"] else 0.0,
            "detections": item["detections"],
        })

    top_domains = []
    for dom_info in domain_map.values():
        cnt = dom_info["scan_count"]
        top_domains.append({
            "domain": dom_info["domain"],
            "scan_count": cnt,
            "avg_risk_score": round(dom_info["risk_sum"] / cnt, 1) if cnt else 0.0,
            "max_risk_score": round(dom_info["max_risk"], 1),
            "total_detections": dom_info["total_detections"],
        })
    top_domains.sort(key=lambda x: (x["avg_risk_score"], x["total_detections"]), reverse=True)

    return {
        "scope": "all" if use_all else "personal",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "total_scans": total_scans,
            "total_detections": total_detections,
            "avg_risk_score": avg_risk_score,
            "high_risk_count": high_risk_count,
            "clean_count": clean_count,
        },
        "risk_distribution": risk_distribution,
        "four_category_counts": four_category_counts,
        "category_counts": dict(category_counts),
        "timeline": timeline,
        "top_domains": top_domains[:15],
    }


@analytics_bp.route("/overview", methods=["GET"])
@jwt_required()
def get_analytics_overview():
    """Returns portfolio analytics metrics, trends, and category distributions."""
    user = get_current_user_obj()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    scope = request.args.get("scope", "personal").lower()
    payload = _build_analytics_payload(user, scope=scope)
    return jsonify(payload), 200


@analytics_bp.route("/export/pdf", methods=["GET"])
@jwt_required()
def export_analytics_pdf():
    """Generates and downloads an executive portfolio analytics PDF report."""
    user = get_current_user_obj()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401

    scope = request.args.get("scope", "personal").lower()
    payload = _build_analytics_payload(user, scope=scope)
    pdf_filename = generate_analytics_pdf_report(payload, user_username=user.username)

    log_activity("analytics_pdf_downloaded", user_id=user.id, details=f"Exported analytics PDF (scope={payload['scope']})")
    storage_dir = current_app.config.get("REPORTS_STORAGE_DIR")
    filepath = os.path.join(storage_dir, pdf_filename)

    return send_file(
        filepath,
        mimetype="application/pdf",
        as_attachment=True,
        download_name="NudgeShield_Executive_Analytics_Report.pdf"
    )
