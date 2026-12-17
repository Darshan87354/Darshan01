import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from .config import config_by_name
from .models import db, User, DetectionRule
from .services.detection_engine import DEFAULT_DETECTION_RULES

jwt = JWTManager()
migrate = Migrate()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["120 per minute"]
)

def create_app(config_name: str = "development") -> Flask:
    app = Flask(__name__)
    config_obj = config_by_name.get(config_name, config_by_name["default"])
    app.config.from_object(config_obj)

    # 1. Initialize Database & Extensions
    db.init_app(app)
    jwt.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)

    # 2. Strict CORS Configuration (Security Control 13)
    origins = app.config.get("CORS_ALLOWED_ORIGINS", ["http://localhost:5173", "http://127.0.0.1:5173"])
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=True)

    # 3. Ensure storage directories exist (Security Control 18)
    os.makedirs(app.config["REPORTS_STORAGE_DIR"], exist_ok=True)
    os.makedirs(app.config["UPLOAD_STORAGE_DIR"], exist_ok=True)

    # 4. Register API Blueprints
    from .routes import auth_bp, scans_bp, reports_bp, security_bp, admin_bp, analytics_bp, developer_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(scans_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(security_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(developer_bp)

    # Rate limiting on sensitive endpoints (Security Control 14)
    limiter.limit("10 per minute")(auth_bp)

    # 5. Health Check Endpoint
    @app.route("/api/health", methods=["GET"])
    def health_check():
        return jsonify({
            "status": "healthy",
            "service": "NudgeShield API",
            "version": "1.0.0",
            "database": "connected"
        }), 200

    # 6. Hardened Security Headers (Security Control 16 & 15)
    @app.after_request
    def set_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: https:; "
            "font-src 'self' data:; "
            "connect-src 'self' http://localhost:* http://127.0.0.1:* ws://localhost:*;"
        )
        if app.config.get("ENFORCE_HTTPS", False):
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
        return response

    # 7. Safe Error Handlers (No stack traces or credential leaks)
    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({"error": "Bad Request", "details": str(error.description if hasattr(error, 'description') else error)}), 400

    @app.errorhandler(401)
    def unauthorized(error):
        return jsonify({"error": "Unauthorized: Authentication required"}), 401

    @app.errorhandler(403)
    def forbidden(error):
        return jsonify({"error": "Forbidden: You do not have permission for this resource"}), 403

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(429)
    def rate_limit_exceeded(error):
        return jsonify({"error": "Too Many Requests: Rate limit exceeded. Please wait a moment."}), 429

    @app.errorhandler(500)
    def internal_error(error):
        return jsonify({"error": "Internal Server Error: An unexpected error occurred"}), 500

    # 8. Seed Default Data Helper
    with app.app_context():
        db.create_all()
        _ensure_sqlite_columns()
        seed_builtin_rules()

    return app


def _ensure_sqlite_columns():
    """Safely adds newly introduced columns to existing SQLite tables if missing."""
    if db.engine.dialect.name != "sqlite":
        return
    migrations = [
        ("scans", "meta_data", "ALTER TABLE scans ADD COLUMN meta_data JSON"),
        ("detections", "page_location", "ALTER TABLE detections ADD COLUMN page_location VARCHAR(256) DEFAULT 'Webpage Element'"),
        ("detections", "mitigation_advice", "ALTER TABLE detections ADD COLUMN mitigation_advice TEXT"),
    ]
    from sqlalchemy import text
    with db.engine.connect() as conn:
        for table_name, col_name, alter_sql in migrations:
            cols = [row[1] for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()]
            if cols and col_name not in cols:
                conn.execute(text(alter_sql))
        conn.commit()

def seed_builtin_rules():
    """Seeds default dark pattern detection rules into the database if not present."""
    for rule in DEFAULT_DETECTION_RULES:
        existing = DetectionRule.query.filter_by(rule_code=rule["rule_code"]).first()
        if not existing:
            new_rule = DetectionRule(
                rule_code=rule["rule_code"],
                name=rule["name"],
                category=rule["category"],
                pattern_regex=rule["pattern_regex"],
                description=rule["explanation"],
                explanation_template=rule["explanation"],
                severity_weight=rule.get("severity_weight", 1.0),
                default_confidence=rule.get("default_confidence", 0.85),
                is_active=True,
                is_builtin=True
            )
            db.session.add(new_rule)
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()

