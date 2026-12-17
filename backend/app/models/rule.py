from datetime import datetime, timezone
from . import db

class DetectionRule(db.Model):
    __tablename__ = "detection_rules"

    id = db.Column(db.Integer, primary_key=True)
    rule_code = db.Column(db.String(64), unique=True, nullable=False, index=True)
    name = db.Column(db.String(128), nullable=False)
    category = db.Column(db.String(64), nullable=False, index=True)
    pattern_regex = db.Column(db.Text, nullable=False)
    description = db.Column(db.Text, nullable=False)
    explanation_template = db.Column(db.Text, nullable=False)
    severity_weight = db.Column(db.Float, default=1.0, nullable=False)  # 0.5 to 3.0
    default_confidence = db.Column(db.Float, default=0.85, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False, index=True)
    is_builtin = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    detections = db.relationship("Detection", backref="rule", lazy="dynamic")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "rule_code": self.rule_code,
            "name": self.name,
            "category": self.category,
            "pattern_regex": self.pattern_regex,
            "description": self.description,
            "explanation_template": self.explanation_template,
            "severity_weight": self.severity_weight,
            "default_confidence": self.default_confidence,
            "is_active": self.is_active,
            "is_builtin": self.is_builtin,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

