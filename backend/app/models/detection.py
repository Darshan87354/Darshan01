from datetime import datetime, timezone
from . import db

class Detection(db.Model):
    __tablename__ = "detections"

    id = db.Column(db.Integer, primary_key=True)
    scan_id = db.Column(db.Integer, db.ForeignKey("scans.id", ondelete="CASCADE"), nullable=False, index=True)
    rule_id = db.Column(db.Integer, db.ForeignKey("detection_rules.id", ondelete="SET NULL"), nullable=True, index=True)
    
    pattern_category = db.Column(db.String(64), nullable=False, index=True)
    suspicious_text = db.Column(db.Text, nullable=False)
    evidence = db.Column(db.Text, nullable=False)
    explanation = db.Column(db.Text, nullable=False)
    confidence_score = db.Column(db.Float, default=0.85, nullable=False)  # 0.0 to 1.0
    severity = db.Column(db.String(20), default="medium", nullable=False)  # low, medium, high, critical
    source_webpage = db.Column(db.String(2048), nullable=True)
    dom_selector = db.Column(db.String(256), nullable=True)
    detection_rule_code = db.Column(db.String(64), nullable=False)  # e.g., 'RULE_URGENCY_01'
    page_location = db.Column(db.String(256), default="Webpage Element", nullable=True)
    mitigation_advice = db.Column(db.Text, nullable=True)
    
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self) -> dict:
        from ..services.detection_engine import get_core_category
        return {
            "id": self.id,
            "scan_id": self.scan_id,
            "rule_id": self.rule_id,
            "pattern_category": self.pattern_category,
            "core_category": get_core_category(self.pattern_category),
            "suspicious_text": self.suspicious_text,
            "evidence": self.evidence,
            "explanation": self.explanation,
            "confidence_score": round(self.confidence_score, 2),
            "severity": self.severity,
            "source_webpage": self.source_webpage,
            "dom_selector": self.dom_selector,
            "page_location": self.page_location or "Webpage Element",
            "mitigation_advice": self.mitigation_advice or "Review terms before confirming.",
            "detection_rule_code": self.detection_rule_code,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

