from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from ..models import User
from ..services.audit_service import log_security_event

def admin_required():
    """
    Decorator enforcing that the caller must possess a valid JWT token
    with the 'admin' role. Rejects standard users with HTTP 403.
    """
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            verify_jwt_in_request()
            user_id = get_jwt_identity()
            # Convert user_id to int if string
            try:
                user_id_int = int(user_id)
            except (ValueError, TypeError):
                user_id_int = user_id

            from ..models import db
            user = db.session.get(User, user_id_int)
            if not user or user.role != "admin":
                log_security_event(
                    event_type="unauthorized_admin_access_attempt",
                    severity="high",
                    user_id=user.id if user else None,
                    target_endpoint=request.path,
                    payload_sample=f"Non-admin role attempt by user ID {user_id}",
                    mitigation_applied="Rejected with 403 Forbidden"
                )
                return jsonify({
                    "error": "Forbidden: Administrative privileges required",
                    "status_code": 403
                }), 403

            return fn(*args, **kwargs)
        return decorator
    return wrapper

def get_current_user_obj() -> User | None:
    """Helper to fetch the current authenticated User object from JWT identity."""
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()
        try:
            user_id_int = int(user_id)
        except (ValueError, TypeError):
            user_id_int = user_id
        from ..models import db
        return db.session.get(User, user_id_int)
    except Exception:
        return None
