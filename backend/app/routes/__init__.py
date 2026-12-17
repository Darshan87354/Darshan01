# Routes package
from .auth import auth_bp
from .scans import scans_bp
from .reports import reports_bp
from .security import security_bp
from .admin import admin_bp
from .analytics import analytics_bp
from .developer import developer_bp

__all__ = [
    "auth_bp",
    "scans_bp",
    "reports_bp",
    "security_bp",
    "admin_bp",
    "analytics_bp",
    "developer_bp",
]

