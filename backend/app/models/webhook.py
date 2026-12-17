import secrets
from datetime import datetime, timezone
from . import db

class WebhookSubscription(db.Model):
    __tablename__ = "webhook_subscriptions"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    target_url = db.Column(db.String(2048), nullable=False)
    secret_token = db.Column(db.String(128), nullable=False)
    events = db.Column(db.String(256), default="scan.completed,risk.high", nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_triggered_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    @staticmethod
    def generate_secret() -> str:
        return f"whsec_{secrets.token_hex(24)}"

    def to_dict(self, include_secret: bool = False) -> dict:
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "target_url": self.target_url,
            "events": [e.strip() for e in (self.events or "").split(",") if e.strip()],
            "is_active": self.is_active,
            "last_triggered_at": self.last_triggered_at.isoformat() if self.last_triggered_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_secret:
            data["secret_token"] = self.secret_token
        else:
            data["secret_preview"] = f"{self.secret_token[:10]}...{self.secret_token[-4:]}"
        return data
