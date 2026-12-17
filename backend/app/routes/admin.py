from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from ..models import db, User, Scan, Detection, DetectionRule, ActivityLog, SecurityEvent
from ..utils.decorators import admin_required, get_current_user_obj
from ..utils.validators import RuleCreateSchema
from ..services.audit_service import log_activity, log_security_event
from ..services.detection_engine import DEFAULT_DETECTION_RULES

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")
rule_create_schema = RuleCreateSchema()

@admin_bp.route("/metrics", methods=["GET"])
@admin_required()
def get_metrics():
    """Aggregates high-level system metrics for the administrative overview."""
    total_users = User.query.count()
    total_scans = Scan.query.count()
    total_detections = Detection.query.count()
    critical_detections = Detection.query.filter_by(severity="critical").count()
    high_detections = Detection.query.filter_by(severity="high").count()

    recent_scans = Scan.query.order_by(Scan.created_at.desc()).limit(5).all()
    recent_events = SecurityEvent.query.order_by(SecurityEvent.created_at.desc()).limit(5).all()

    return jsonify({
        "total_users": total_users,
        "total_scans": total_scans,
        "total_detections": total_detections,
        "critical_detections": critical_detections,
        "high_detections": high_detections,
        "recent_scans": [s.to_dict(include_detections=False) for s in recent_scans],
        "recent_security_events": [e.to_dict() for e in recent_events]
    }), 200

@admin_bp.route("/users", methods=["GET"])
@admin_required()
def list_users():
    """Lists registered users with pagination and search."""
    search = request.args.get("q", "").strip()
    page = max(1, int(request.args.get("page", 1)))
    per_page = min(100, max(1, int(request.args.get("per_page", 20))))

    query = User.query
    if search:
        query = query.filter(
            (User.username.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%"))
        )

    pagination = query.order_by(User.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        "users": [u.to_dict(include_sensitive=False) for u in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
    }), 200

@admin_bp.route("/users/<int:user_id>", methods=["PUT"])
@admin_required()
def update_user(user_id: int):
    """Updates user active status or role (Admin privileges)."""
    admin_user = get_current_user_obj()
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}

    if "role" in data:
        new_role = data["role"]
        if new_role not in ("user", "admin"):
            return jsonify({"error": "Invalid role specified"}), 400
        user.role = new_role

    if "is_active" in data:
        # Prevent self-deactivation by admin
        if user.id == admin_user.id and not data["is_active"]:
            return jsonify({"error": "Cannot deactivate your own administrative account"}), 400
        user.is_active = bool(data["is_active"])

    db.session.commit()
    log_activity("admin_user_updated", user_id=admin_user.id, details=f"Admin updated user #{user.id} ({user.username})")

    return jsonify({
        "message": "User updated successfully",
        "user": user.to_dict(include_sensitive=False)
    }), 200

@admin_bp.route("/rules", methods=["GET"])
@admin_required()
def list_rules():
    """Lists both built-in default rules and custom database rules."""
    db_rules = DetectionRule.query.order_by(DetectionRule.category.asc()).all()
    db_rules_dict = [r.to_dict() for r in db_rules]

    # Combine with built-in default rules
    all_rules = list(DEFAULT_DETECTION_RULES)
    for r in db_rules_dict:
        if not any(x["rule_code"] == r["rule_code"] for x in all_rules):
            all_rules.append(r)

    return jsonify({
        "rules": all_rules,
        "total_rules": len(all_rules),
        "custom_rules_count": len(db_rules)
    }), 200

@admin_bp.route("/rules", methods=["POST"])
@admin_required()
def create_rule():
    """Creates a new custom detection rule."""
    admin_user = get_current_user_obj()
    data = request.get_json(silent=True) or {}
    try:
        validated = rule_create_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    if DetectionRule.query.filter_by(rule_code=validated["rule_code"]).first():
        return jsonify({"error": f"Rule code '{validated['rule_code']}' already exists"}), 409

    rule = DetectionRule(
        rule_code=validated["rule_code"],
        name=validated["name"],
        category=validated["category"],
        pattern_regex=validated["pattern_regex"],
        description=validated["description"],
        explanation_template=validated["explanation_template"],
        severity_weight=validated.get("severity_weight", 1.0),
        default_confidence=validated.get("default_confidence", 0.85),
        is_active=validated.get("is_active", True),
        is_builtin=False
    )
    db.session.add(rule)
    db.session.commit()

    log_activity("rule_created", user_id=admin_user.id, details=f"Created custom detection rule {rule.rule_code}")

    return jsonify({
        "message": "Rule created successfully",
        "rule": rule.to_dict()
    }), 201

@admin_bp.route("/rules/<int:rule_id>", methods=["PUT"])
@admin_required()
def update_rule(rule_id: int):
    """Updates custom detection rule properties."""
    admin_user = get_current_user_obj()
    rule = db.session.get(DetectionRule, rule_id)
    if not rule:
        return jsonify({"error": "Rule not found"}), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        rule.name = str(data["name"])[:128]
    if "pattern_regex" in data:
        rule.pattern_regex = str(data["pattern_regex"])
    if "description" in data:
        rule.description = str(data["description"])
    if "explanation_template" in data:
        rule.explanation_template = str(data["explanation_template"])
    if "severity_weight" in data:
        rule.severity_weight = float(data["severity_weight"])
    if "is_active" in data:
        rule.is_active = bool(data["is_active"])

    db.session.commit()
    log_activity("rule_updated", user_id=admin_user.id, details=f"Updated rule {rule.rule_code}")

    return jsonify({
        "message": "Rule updated successfully",
        "rule": rule.to_dict()
    }), 200

@admin_bp.route("/rules/<int:rule_id>", methods=["DELETE"])
@admin_required()
def delete_rule(rule_id: int):
    """Deletes a custom detection rule."""
    admin_user = get_current_user_obj()
    rule = db.session.get(DetectionRule, rule_id)
    if not rule:
        return jsonify({"error": "Rule not found"}), 404

    if rule.is_builtin:
        return jsonify({"error": "Built-in system rules cannot be deleted"}), 400

    code = rule.rule_code
    db.session.delete(rule)
    db.session.commit()
    log_activity("rule_deleted", user_id=admin_user.id, details=f"Deleted custom rule {code}")

    return jsonify({"message": f"Rule {code} deleted"}), 200

@admin_bp.route("/activity-logs", methods=["GET"])
@admin_required()
def get_activity_logs():
    """Lists audit activity logs."""
    page = max(1, int(request.args.get("page", 1)))
    per_page = min(100, max(1, int(request.args.get("per_page", 30))))

    pagination = ActivityLog.query.order_by(ActivityLog.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        "logs": [l.to_dict() for l in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages
    }), 200
