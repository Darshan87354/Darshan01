from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

from .user import User
from .scan import Scan
from .detection import Detection
from .rule import DetectionRule
from .report import Report
from .activity_log import ActivityLog
from .security_event import SecurityEvent
from .webhook import WebhookSubscription

__all__ = [
    "db",
    "User",
    "Scan",
    "Detection",
    "DetectionRule",
    "Report",
    "ActivityLog",
    "SecurityEvent",
    "WebhookSubscription",
]

