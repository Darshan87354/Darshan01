import uuid
from datetime import datetime, timezone
from . import db

class Report(db.Model):
    __tablename__ = "reports"

    id = db.Column(db.Integer, primary_key=True)
    scan_id = db.Column(db.Integer, db.ForeignKey("scans.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    report_uuid = db.Column(db.String(64), unique=True, nullable=False, default=lambda: str(uuid.uuid4()), index=True)
    title = db.Column(db.String(256), nullable=False)
    summary = db.Column(db.Text, nullable=True)
    pdf_filename = db.Column(db.String(256), nullable=True)
    csv_filename = db.Column(db.String(256), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "scan_id": self.scan_id,
            "user_id": self.user_id,
            "report_uuid": self.report_uuid,
            "title": self.title,
            "summary": self.summary,
            "has_pdf": bool(self.pdf_filename),
            "has_csv": bool(self.csv_filename),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

