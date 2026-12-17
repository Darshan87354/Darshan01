from __future__ import annotations
import os
from typing import Optional, Tuple
from flask import Blueprint, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required
from ..models import db, Scan, Report, User
from ..utils.decorators import get_current_user_obj
from ..services.report_generator import generate_pdf_report, generate_csv_report, ensure_storage_dirs
from ..services.audit_service import log_activity, log_security_event

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


def check_scan_authorization(scan_id: int) -> Tuple[Optional[Scan], Optional[User], Optional[str]]:
    """Helper verifying scan existence and caller ownership (Anti-IDOR)."""
    user = get_current_user_obj()
    if not user:
        return None, None, "Unauthorized"

    scan = db.session.get(Scan, scan_id)
    if not scan:
        return None, user, "Scan not found"

    if scan.user_id != user.id and user.role != "admin":
        log_security_event(
            event_type="idor_report_access_blocked",
            severity="high",
            user_id=user.id,
            target_endpoint=f"/api/reports/{scan_id}",
            payload_sample=f"User {user.id} attempted to access report for Scan {scan_id} owned by {scan.user_id}",
            mitigation_applied="Rejected with 403 Forbidden"
        )
        return None, user, "Forbidden"

    return scan, user, None


def _resolve_safe_report_path(filename: str) -> str:
    """Resolves a generated report filename safely inside REPORTS_STORAGE_DIR."""
    storage_dir = ensure_storage_dirs()
    safe_name = os.path.basename(filename)
    abs_dir = os.path.abspath(storage_dir)
    abs_file = os.path.abspath(os.path.join(abs_dir, safe_name))
    if os.path.commonpath([abs_dir, abs_file]) != abs_dir:
        raise ValueError("Invalid report file path")
    return abs_file


def _authorize_or_error(scan_id: int, forbidden_message: str):
    scan, user, error = check_scan_authorization(scan_id)
    if error == "Unauthorized":
        return None, None, (jsonify({"error": "Unauthorized"}), 401)
    if error == "Scan not found":
        return None, None, (jsonify({"error": "Scan not found"}), 404)
    if error == "Forbidden":
        return None, None, (jsonify({"error": forbidden_message}), 403)
    return scan, user, None


def _get_or_create_report(scan: Scan) -> Report:
    report = Report.query.filter_by(scan_id=scan.id).first()
    if not report:
        report = Report(
            scan_id=scan.id,
            user_id=scan.user_id,
            title=f"Dark Pattern Audit - {scan.page_title or scan.target_url or 'Snippet'}"[:255],
            summary=f"Audit completed with {scan.total_detections or 0} findings and risk score {scan.risk_score or 0.0}."
        )
        db.session.add(report)
    return report


@reports_bp.route("/<int:scan_id>", methods=["GET"])
@jwt_required()
def get_report_meta(scan_id: int):
    """Retrieves metadata of the report associated with a scan."""
    scan, user, err_resp = _authorize_or_error(scan_id, "Forbidden: You do not own this report")
    if err_resp:
        return err_resp

    report = _get_or_create_report(scan)
    db.session.commit()
    return jsonify(report.to_dict()), 200


@reports_bp.route("/<int:scan_id>/pdf", methods=["GET"])
@jwt_required()
def download_pdf_report(scan_id: int):
    """
    Generates and downloads a signed PDF report for a scan.
    Enforces ownership check so users cannot download reports belonging to other users.
    """
    scan, user, err_resp = _authorize_or_error(scan_id, "Forbidden: You do not have permission to download this report")
    if err_resp:
        return err_resp

    try:
        scan_dict = scan.to_dict(include_detections=True)
        pdf_filename = generate_pdf_report(scan_dict, user_username=user.username)
        filepath = _resolve_safe_report_path(pdf_filename)

        report = _get_or_create_report(scan)
        report.pdf_filename = os.path.basename(pdf_filename)
        db.session.commit()

        log_activity("pdf_report_downloaded", user_id=user.id, details=f"Downloaded PDF report for scan #{scan.id}")

        return send_file(
            filepath,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"NudgeShield_Scan_{scan.id}_Audit_Report.pdf"
        )
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to generate PDF report"}), 500


@reports_bp.route("/<int:scan_id>/csv", methods=["GET"])
@jwt_required()
def download_csv_report(scan_id: int):
    """
    Generates and downloads a CSV data export for a scan.
    Enforces ownership check.
    """
    scan, user, err_resp = _authorize_or_error(scan_id, "Forbidden: You do not have permission to download this report")
    if err_resp:
        return err_resp

    try:
        scan_dict = scan.to_dict(include_detections=True)
        csv_filename = generate_csv_report(scan_dict)
        filepath = _resolve_safe_report_path(csv_filename)

        report = _get_or_create_report(scan)
        report.csv_filename = os.path.basename(csv_filename)
        db.session.commit()

        log_activity("csv_report_downloaded", user_id=user.id, details=f"Downloaded CSV report for scan #{scan.id}")

        return send_file(
            filepath,
            mimetype="text/csv",
            as_attachment=True,
            download_name=f"NudgeShield_Scan_{scan.id}_Detections.csv"
        )
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to generate CSV report"}), 500
