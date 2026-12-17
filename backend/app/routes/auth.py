from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    jwt_required,
    get_jwt_identity,
)
from marshmallow import ValidationError
from ..models import db, User
from ..utils.validators import RegisterSchema, LoginSchema, ChangePasswordSchema
from ..utils.decorators import get_current_user_obj
from ..services.audit_service import log_activity, log_security_event

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

register_schema = RegisterSchema()
login_schema = LoginSchema()
change_pwd_schema = ChangePasswordSchema()

@auth_bp.route("/register", methods=["POST"])
def register():
    """User registration with strong password hashing and validation."""
    data = request.get_json(silent=True) or {}
    try:
        validated = register_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    username = validated["username"].strip()
    email = validated["email"].strip().lower()
    password = validated["password"]

    # Check for existing user
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "Username is already taken"}), 409

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email address is already registered"}), 409

    # Determine default role (first user can be admin if no users exist)
    user_count = User.query.count()
    role = "admin" if user_count == 0 else "user"

    new_user = User(
        username=username,
        email=email,
        role=role,
        is_active=True
    )
    new_user.set_password(password)
    new_user.generate_api_key()

    db.session.add(new_user)
    db.session.commit()

    log_activity("user_registered", user_id=new_user.id, details=f"User {username} registered successfully")

    # Generate JWT tokens (store user id as string for JWT compatibility)
    access_token = create_access_token(identity=str(new_user.id))
    refresh_token = create_refresh_token(identity=str(new_user.id))

    return jsonify({
        "message": "User registered successfully",
        "user": new_user.to_dict(include_sensitive=True),
        "access_token": access_token,
        "refresh_token": refresh_token,
    }), 201

@auth_bp.route("/login", methods=["POST"])
def login():
    """User login returning JWT access and refresh tokens."""
    data = request.get_json(silent=True) or {}
    try:
        validated = login_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    identifier = validated["username"].strip()
    password = validated["password"]

    # Allow login by username or email
    user = User.query.filter(
        (User.username == identifier) | (User.email == identifier.lower())
    ).first()

    if not user or not user.check_password(password):
        log_security_event(
            event_type="failed_login_attempt",
            severity="warning",
            user_id=user.id if user else None,
            payload_sample=f"Failed login identifier: {identifier[:30]}",
            mitigation_applied="Rejected with 401 Unauthorized"
        )
        return jsonify({"error": "Invalid username or password"}), 401

    if not user.is_active:
        return jsonify({"error": "Account has been deactivated. Please contact support."}), 403

    log_activity("user_login", user_id=user.id, details="User logged in successfully")

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    return jsonify({
        "message": "Login successful",
        "user": user.to_dict(include_sensitive=True),
        "access_token": access_token,
        "refresh_token": refresh_token,
    }), 200

@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh_token():
    """Generates a new access token using a valid refresh token."""
    identity = get_jwt_identity()
    user = db.session.get(User, int(identity))
    if not user or not user.is_active:
        return jsonify({"error": "User account inactive or removed"}), 401

    new_access_token = create_access_token(identity=identity)
    return jsonify({
        "access_token": new_access_token
    }), 200

@auth_bp.route("/profile", methods=["GET"])
@jwt_required()
def get_profile():
    """Returns the authenticated user's profile and pairing credentials."""
    user = get_current_user_obj()
    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({
        "user": user.to_dict(include_sensitive=True)
    }), 200

@auth_bp.route("/change-password", methods=["PUT"])
@jwt_required()
def change_password():
    """Allows authenticated user to update their account password."""
    user = get_current_user_obj()
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}
    try:
        validated = change_pwd_schema.load(data)
    except ValidationError as err:
        return jsonify({"error": "Validation failed", "details": err.messages}), 400

    if not user.check_password(validated["current_password"]):
        return jsonify({"error": "Current password is incorrect"}), 400

    user.set_password(validated["new_password"])
    db.session.commit()

    log_activity("password_changed", user_id=user.id, details="User changed their password")
    return jsonify({"message": "Password updated successfully"}), 200

@auth_bp.route("/api-key", methods=["POST"])
@jwt_required()
def regenerate_api_key():
    """Regenerates the personal API token for Browser Extension pairing."""
    user = get_current_user_obj()
    if not user:
        return jsonify({"error": "User not found"}), 404

    new_key = user.generate_api_key()
    db.session.commit()

    log_activity("api_key_regenerated", user_id=user.id, details="Extension API key regenerated")
    return jsonify({
        "message": "API key generated successfully",
        "api_key": new_key
    }), 200
