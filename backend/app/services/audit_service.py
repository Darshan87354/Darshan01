from typing import Optional
from flask import request
from ..models import db, ActivityLog, SecurityEvent

def log_activity(
    action: str,
    user_id: Optional[int] = None,
    details: Optional[str] = None
) -> ActivityLog:
    """Records an administrative or user operation into the audit log."""
    ip_address = request.remote_addr if request else None
    user_agent = request.headers.get("User-Agent")[:250] if request and request.headers.get("User-Agent") else None

    entry = ActivityLog(
        user_id=user_id,
        action=action,
        details=details,
        ip_address=ip_address,
        user_agent=user_agent
    )
    db.session.add(entry)
    db.session.commit()
    return entry

def log_security_event(
    event_type: str,
    severity: str = "warning",
    user_id: Optional[int] = None,
    target_endpoint: Optional[str] = None,
    payload_sample: Optional[str] = None,
    mitigation_applied: Optional[str] = None
) -> SecurityEvent:
    """Records security incidents such as blocked SSRF, rate limit triggers, or unauthorized access."""
    ip_address = request.remote_addr if request else "127.0.0.1"
    endpoint = target_endpoint or (request.path if request else "")

    event = SecurityEvent(
        event_type=event_type,
        severity=severity,
        source_ip=ip_address,
        user_id=user_id,
        target_endpoint=endpoint[:250] if endpoint else None,
        payload_sample=payload_sample[:500] if payload_sample else None,
        mitigation_applied=mitigation_applied
    )
    db.session.add(event)
    db.session.commit()
    return event

