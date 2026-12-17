import secrets
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from . import db

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(20), default="user", nullable=False, index=True)  # 'user' | 'admin'
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    api_key = db.Column(db.String(64), unique=True, nullable=True, index=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    scans = db.relationship("Scan", backref="user", cascade="all, delete-orphan", lazy="dynamic")
    reports = db.relationship("Report", backref="user", cascade="all, delete-orphan", lazy="dynamic")
    activity_logs = db.relationship("ActivityLog", backref="user", cascade="all, delete-orphan", lazy="dynamic")

    def set_password(self, password: str):
        # Werkzeug uses pbkdf2:sha256 with strong salt by default (Security Control 2)
        self.password_hash = generate_password_hash(password, method="pbkdf2:sha256")

    def check_password(self, password: str) -> bool:
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)

    def generate_api_key(self) -> str:
        self.api_key = f"ns_{secrets.token_urlsafe(32)}"
        return self.api_key

    def to_dict(self, include_sensitive: bool = False) -> dict:
        data = {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "role": self.role,
            "is_active": self.is_active,
            "api_key_configured": bool(self.api_key),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_sensitive and self.api_key:
            data["api_key"] = self.api_key
        return data

