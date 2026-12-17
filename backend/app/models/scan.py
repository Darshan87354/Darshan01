from datetime import datetime, timezone
from . import db

class Scan(db.Model):
    __tablename__ = "scans"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    target_url = db.Column(db.String(2048), nullable=True, index=True)
    scan_type = db.Column(db.String(32), default="url", nullable=False)  # 'url', 'dom_snippet', 'extension'
    status = db.Column(db.String(32), default="pending", nullable=False, index=True)  # 'pending', 'processing', 'completed', 'failed'
    risk_score = db.Column(db.Float, default=0.0, nullable=False)
    risk_level = db.Column(db.String(20), default="safe", nullable=False)  # 'safe', 'low', 'medium', 'high', 'critical'
    page_title = db.Column(db.String(512), nullable=True)
    total_detections = db.Column(db.Integer, default=0, nullable=False)
    error_message = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    completed_at = db.Column(db.DateTime, nullable=True)
    meta_data = db.Column(db.JSON, nullable=True)

    # Relationships
    detections = db.relationship("Detection", backref="scan", cascade="all, delete-orphan", lazy="joined")
    report = db.relationship("Report", backref="scan", cascade="all, delete-orphan", uselist=False)

    def to_dict(self, include_detections: bool = True) -> dict:
        meta = self.meta_data or {}
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "target_url": self.target_url,
            "scan_type": self.scan_type,
            "status": self.status,
            "risk_score": round(self.risk_score, 2),
            "risk_level": self.risk_level,
            "page_title": self.page_title,
            "total_detections": self.total_detections,
            "error_message": self.error_message,
            "pricing_data": meta.get("pricing_data"),
            "price_comparison": meta.get("price_comparison"),
            "pillar_status": meta.get("pillar_status"),
            "real_time_warnings": meta.get("real_time_warnings", []),
            "stock_elements": meta.get("stock_elements", []),
            "timer_elements": meta.get("timer_elements", []),
            "review_snippets": meta.get("review_snippets", []),
            "located_segments": meta.get("located_segments", []),
            "interactive_elements": meta.get("interactive_elements", []),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }
        if include_detections:
            data["detections"] = [d.to_dict() for d in self.detections]
        return data


