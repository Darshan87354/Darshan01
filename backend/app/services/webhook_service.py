import hmac
import hashlib
import json
from datetime import datetime, timezone
from typing import Dict, Any, Tuple
import requests
from ..models import db, WebhookSubscription
from .ssrf_validator import validate_url_for_ssrf


def sign_webhook_payload(payload_bytes: bytes, secret: str) -> str:
    """Computes an HMAC-SHA256 signature header in the form 'sha256=<hex>'."""
    digest = hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def verify_webhook_signature(payload_bytes: bytes, secret: str, signature_header: str) -> bool:
    """
    Validates an incoming webhook signature using constant-time comparison
    (Security Control 17).
    """
    if not signature_header or not secret:
        return False
    expected = sign_webhook_payload(payload_bytes, secret)
    return hmac.compare_digest(expected, signature_header.strip())


def dispatch_webhook_event(user_id: int, event_name: str, payload: Dict[str, Any]) -> list:
    """
    Dispatches signed webhook notifications to active user subscriptions,
    re-validating target URLs against SSRF rules before making outbound requests.
    """
    subs = WebhookSubscription.query.filter_by(user_id=user_id, is_active=True).all()
    results = []

    envelope = {
        "event": event_name,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "data": payload,
    }
    raw_bytes = json.dumps(envelope, separators=(",", ":"), sort_keys=True).encode("utf-8")

    for sub in subs:
        subscribed_events = [e.strip() for e in (sub.events or "").split(",") if e.strip()]
        if subscribed_events and event_name not in subscribed_events and "*" not in subscribed_events:
            continue

        is_safe, reason, _ = validate_url_for_ssrf(sub.target_url)
        if not is_safe:
            results.append({"webhook_id": sub.id, "delivered": False, "error": f"SSRF blocked: {reason}"})
            continue

        sig = sign_webhook_payload(raw_bytes, sub.secret_token)
        try:
            resp = requests.post(
                sub.target_url,
                data=raw_bytes,
                headers={
                    "Content-Type": "application/json",
                    "X-NudgeShield-Event": event_name,
                    "X-NudgeShield-Signature": sig,
                },
                timeout=(3, 5),
                allow_redirects=False,
            )
            sub.last_triggered_at = datetime.now(timezone.utc)
            db.session.commit()
            results.append({"webhook_id": sub.id, "delivered": 200 <= resp.status_code < 300, "status_code": resp.status_code})
        except requests.RequestException as exc:
            results.append({"webhook_id": sub.id, "delivered": False, "error": str(exc)})

    return results
