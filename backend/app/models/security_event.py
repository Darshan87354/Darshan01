from datetime import datetime, timezone
from . import db

class SecurityEvent(db.Model):
    __tablename__ = "security_events"

    id = db.Column(db.Integer, primary_key=True)
    event_type = db.Column(db.String(64), nullable=False, index=True)  # 'ssrf_blocked', 'rate_limit_exceeded', 'unauthorized_access', 'sqli_attempt_blocked', 'idor_blocked'
    severity = db.Column(db.String(20), default="warning", nullable=False)  # 'info', 'warning', 'high', 'critical'
    source_ip = db.Column(db.String(64), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    target_endpoint = db.Column(db.String(256), nullable=True)
    payload_sample = db.Column(db.Text, nullable=True)
    mitigation_applied = db.Column(db.String(256), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "event_type": self.event_type,
            "severity": self.severity,
            "source_ip": self.source_ip,
            "user_id": self.user_id,
            "target_endpoint": self.target_endpoint,
            "payload_sample": self.payload_sample,
            "mitigation_applied": self.mitigation_applied,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

