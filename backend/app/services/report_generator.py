import os
import csv
import uuid
from typing import Dict, Any, Optional
from xml.sax.saxutils import escape
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from flask import current_app


def _xml_safe(value: Any, max_len: Optional[int] = None) -> str:
    """Escapes untrusted text so ReportLab Paragraph XML parser never throws on <, >, or &."""
    text = "" if value is None else str(value)
    if max_len is not None:
        text = text[:max_len]
    return escape(text)


def _csv_safe(value: Any) -> str:
    """Safely converts values to string and neutralizes CSV formula injection."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@"):
        return "'" + text
    return text


def ensure_storage_dirs() -> str:
    """Ensure report storage directory exists and return its path."""
    reports_dir = current_app.config.get("REPORTS_STORAGE_DIR") or os.path.join(current_app.instance_path, "reports")
    os.makedirs(reports_dir, exist_ok=True)
    return reports_dir

def generate_pdf_report(scan_data: Dict[str, Any], user_username: str) -> str:
    """
    Generates an audit PDF report using ReportLab with clean typography,
    risk metrics, detection breakdown, and regulatory disclaimers.
    Returns relative filename.
    """
    storage_dir = ensure_storage_dirs()
    filename = f"nudgeshield_report_{uuid.uuid4().hex[:12]}.pdf"
    filepath = os.path.join(storage_dir, filename)

    doc = SimpleDocTemplate(
        filepath,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Heading1"],
        fontSize=20,
        leading=24,
        textColor=colors.HexColor("#0f172a")
    )
    subtitle_style = ParagraphStyle(
        "DocSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#475569")
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=13,
        leading=17,
        textColor=colors.HexColor("#1e293b"),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        "TableBody",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor("#1e293b")
    )
    disclaimer_style = ParagraphStyle(
        "DisclaimerText",
        parent=styles["Italic"],
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#64748b")
    )

    story = []

    # Header
    story.append(Paragraph("<b>NudgeShield</b> &mdash; Dark Pattern Audit Report", title_style))
    story.append(Spacer(1, 4))
    gen_ts = _xml_safe(scan_data.get("completed_at") or scan_data.get("created_at") or "N/A")
    story.append(Paragraph(f"Audited by: {_xml_safe(user_username)} | Generated: {gen_ts}", subtitle_style))
    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#2563eb"), spaceAfter=12))

    # Scan Summary Table
    risk_level = (scan_data.get("risk_level") or "safe").upper()
    risk_score = scan_data.get("risk_score") if scan_data.get("risk_score") is not None else 0.0
    risk_color = colors.HexColor("#16a34a") if risk_level == "SAFE" else (
        colors.HexColor("#ca8a04") if risk_level in ("LOW", "MEDIUM") else colors.HexColor("#dc2626")
    )

    target_label = _xml_safe(scan_data.get("target_url") or scan_data.get("page_title") or "DOM Snippet", max_len=300)
    status_label = _xml_safe((scan_data.get("status") or "completed").capitalize())
    total_det = _xml_safe(scan_data.get("total_detections") if scan_data.get("total_detections") is not None else 0)

    summary_data = [
        [Paragraph("<b>Target URL / Title</b>", body_style), Paragraph(target_label, body_style)],
        [Paragraph("<b>Scan Status</b>", body_style), Paragraph(status_label, body_style)],
        [Paragraph("<b>Total Detections</b>", body_style), Paragraph(total_det, body_style)],
        [Paragraph("<b>Risk Score &amp; Level</b>", body_style), Paragraph(f"<b>{_xml_safe(risk_score)}/100 ({_xml_safe(risk_level)})</b>", ParagraphStyle("Risk", parent=body_style, textColor=risk_color))],
    ]

    summary_table = Table(summary_data, colWidths=[140, 400])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 14))

    # Findings Breakdown
    detections = scan_data.get("detections", [])
    story.append(Paragraph(f"<b>Detailed Findings ({len(detections)})</b>", heading_style))

    if not detections:
        story.append(Paragraph("No suspicious dark patterns were detected during this scan.", body_style))
    else:
        table_rows = [
            [
                Paragraph("<b>Category</b>", body_style),
                Paragraph("<b>Suspicious Text & Evidence</b>", body_style),
                Paragraph("<b>Severity</b>", body_style),
                Paragraph("<b>Confidence</b>", body_style),
                Paragraph("<b>Explanation</b>", body_style)
            ]
        ]

        for d in detections[:30]:  # Cap at 30 items for document balance
            cat = _xml_safe(d.get("pattern_category") or "N/A")
            susp = _xml_safe(d.get("suspicious_text") or "", max_len=200)
            evid = _xml_safe(d.get("evidence") or "", max_len=140)
            loc = _xml_safe(d.get("page_location") or "Webpage Element", max_len=60)
            sev = _xml_safe((d.get("severity") or "medium").capitalize())
            conf_raw = d.get("confidence_score")
            conf_pct = int(float(conf_raw if conf_raw is not None else 0.85) * 100)
            expl = _xml_safe(d.get("explanation") or "", max_len=350)

            table_rows.append([
                Paragraph(f"<b>{cat}</b><br/><font size='7' color='#475569'>Location: {loc}</font>", body_style),
                Paragraph(f"<i>&ldquo;{susp}&rdquo;</i><br/><br/>Evidence: {evid}", body_style),
                Paragraph(sev, body_style),
                Paragraph(f"{conf_pct}%", body_style),
                Paragraph(expl, body_style),
            ])

        det_table = Table(table_rows, colWidths=[100, 160, 60, 60, 160])
        det_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(det_table)

    story.append(Spacer(1, 20))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#94a3b8"), spaceAfter=8))
    story.append(Paragraph(
        "<b>Notice & Disclaimer:</b> NudgeShield evaluates potential suspicious design patterns using automated explainable heuristics. "
        "Findings indicate potentially deceptive or coercive UX architecture and do not constitute a legal determination of regulatory violation.",
        disclaimer_style
    ))

    doc.build(story)
    return filename


def generate_csv_report(scan_data: Dict[str, Any]) -> str:
    """
    Generates a CSV export of the scan detections.
    Returns relative filename.
    """
    storage_dir = ensure_storage_dirs()
    filename = f"nudgeshield_report_{uuid.uuid4().hex[:12]}.csv"
    filepath = os.path.join(storage_dir, filename)

    fieldnames = [
        "scan_id",
        "target_url",
        "scan_timestamp",
        "pattern_category",
        "severity",
        "confidence_score",
        "suspicious_text",
        "evidence",
        "explanation",
        "rule_code"
    ]

    detections = scan_data.get("detections", [])
    scan_id = scan_data.get("id")
    target_url = scan_data.get("target_url", "")
    created_at = scan_data.get("created_at", "")

    with open(filepath, mode="w", newline="", encoding="utf-8") as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()

        if not detections:
            writer.writerow({
                "scan_id": scan_id,
                "target_url": target_url,
                "scan_timestamp": created_at,
                "pattern_category": "None",
                "severity": "None",
                "confidence_score": 1.0,
                "suspicious_text": "N/A",
                "evidence": "No suspicious dark patterns detected",
                "explanation": "Page evaluated clean under rule set",
                "rule_code": "CLEAN"
            })
        else:
            for d in detections:
                writer.writerow({
                    "scan_id": scan_id,
                    "target_url": _csv_safe(target_url),
                    "scan_timestamp": created_at,
                    "pattern_category": _csv_safe(d.get("pattern_category")),
                    "severity": _csv_safe(d.get("severity")),
                    "confidence_score": d.get("confidence_score"),
                    "suspicious_text": _csv_safe(d.get("suspicious_text")),
                    "evidence": _csv_safe(d.get("evidence")),
                    "explanation": _csv_safe(d.get("explanation")),
                    "rule_code": _csv_safe(d.get("detection_rule_code")),
                })

    return filename


def generate_analytics_pdf_report(analytics_data: Dict[str, Any], user_username: str) -> str:
    """
    Generates an executive portfolio-wide Analytics PDF report summarizing
    trends, 4-category & 13-category breakdowns, and top audited domains.
    """
    storage_dir = ensure_storage_dirs()
    filename = f"nudgeshield_analytics_{uuid.uuid4().hex[:12]}.pdf"
    filepath = os.path.join(storage_dir, filename)

    doc = SimpleDocTemplate(
        filepath,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("AnTitle", parent=styles["Heading1"], fontSize=19, leading=23, textColor=colors.HexColor("#0f172a"))
    subtitle_style = ParagraphStyle("AnSub", parent=styles["Normal"], fontSize=9.5, leading=13, textColor=colors.HexColor("#475569"))
    heading_style = ParagraphStyle("AnHead", parent=styles["Heading2"], fontSize=12.5, leading=16, textColor=colors.HexColor("#1e293b"), spaceBefore=12, spaceAfter=6)
    body_style = ParagraphStyle("AnBody", parent=styles["Normal"], fontSize=8.5, leading=11, textColor=colors.HexColor("#1e293b"))
    disclaimer_style = ParagraphStyle("AnDisc", parent=styles["Italic"], fontSize=7.5, leading=10, textColor=colors.HexColor("#64748b"))

    story = []
    summary = analytics_data.get("summary", {})
    story.append(Paragraph("<b>NudgeShield</b> &mdash; Executive Dark Pattern Analytics Report", title_style))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        f"Generated for: {_xml_safe(user_username)} | Scope: {_xml_safe((analytics_data.get('scope') or 'personal').upper())} | Generated: {_xml_safe(analytics_data.get('generated_at') or '')}",
        subtitle_style
    ))
    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#2563eb"), spaceAfter=12))

    # Portfolio Summary Table
    kpi_data = [
        [Paragraph("<b>Total Web Audits</b>", body_style), Paragraph(str(summary.get("total_scans", 0)), body_style),
         Paragraph("<b>Total Detections</b>", body_style), Paragraph(str(summary.get("total_detections", 0)), body_style)],
        [Paragraph("<b>Average Risk Score</b>", body_style), Paragraph(f"{summary.get('avg_risk_score', 0)}/100", body_style),
         Paragraph("<b>High/Critical Websites</b>", body_style), Paragraph(str(summary.get("high_risk_count", 0)), body_style)],
    ]
    kpi_table = Table(kpi_data, colWidths=[125, 145, 135, 135])
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(kpi_table)
    story.append(Spacer(1, 12))

    # Four-Category Core Breakdown
    story.append(Paragraph("<b>Four-Category Primary Detection Breakdown</b>", heading_style))
    four_cats = analytics_data.get("four_category_counts", {})
    four_rows = [[Paragraph("<b>Core Category</b>", body_style), Paragraph("<b>Detections</b>", body_style)]]
    for k, v in four_cats.items():
        four_rows.append([Paragraph(_xml_safe(k), body_style), Paragraph(str(v), body_style)])
    four_table = Table(four_rows, colWidths=[380, 160])
    four_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(four_table)
    story.append(Spacer(1, 12))

    # Detailed 13-Category Breakdown
    story.append(Paragraph("<b>Detailed CCPA Category Distribution</b>", heading_style))
    cat_counts = analytics_data.get("category_counts", {})
    if cat_counts:
        cat_rows = [[Paragraph("<b>Dark Pattern Category</b>", body_style), Paragraph("<b>Count</b>", body_style)]]
        for k, v in sorted(cat_counts.items(), key=lambda x: x[1], reverse=True):
            cat_rows.append([Paragraph(_xml_safe(k), body_style), Paragraph(str(v), body_style)])
        cat_table = Table(cat_rows, colWidths=[380, 160])
        cat_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(cat_table)
    else:
        story.append(Paragraph("No dark pattern detections recorded across audited scans.", body_style))
    story.append(Spacer(1, 12))

    # Top Audited Domains
    story.append(Paragraph("<b>Top Audited Domains &amp; Risk Telemetry</b>", heading_style))
    top_domains = analytics_data.get("top_domains", [])
    if top_domains:
        dom_rows = [[
            Paragraph("<b>Domain</b>", body_style),
            Paragraph("<b>Scans</b>", body_style),
            Paragraph("<b>Avg Risk</b>", body_style),
            Paragraph("<b>Detections</b>", body_style),
        ]]
        for d in top_domains[:15]:
            dom_rows.append([
                Paragraph(_xml_safe(d.get("domain") or "N/A", max_len=120), body_style),
                Paragraph(str(d.get("scan_count", 0)), body_style),
                Paragraph(f"{d.get('avg_risk_score', 0)}/100", body_style),
                Paragraph(str(d.get("total_detections", 0)), body_style),
            ])
        dom_table = Table(dom_rows, colWidths=[260, 80, 100, 100])
        dom_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(dom_table)
    else:
        story.append(Paragraph("No domain records found yet.", body_style))

    story.append(Spacer(1, 18))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#94a3b8"), spaceAfter=8))
    story.append(Paragraph(
        "<b>Notice & Disclaimer:</b> NudgeShield analytics reflect automated heuristic telemetry and identify potentially deceptive patterns without making legal determinations.",
        disclaimer_style
    ))

    doc.build(story)
    return filename

