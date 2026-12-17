import pytest

def test_security_headers_present(client):
    """Verify essential security headers are injected into HTTP responses (Control 16)."""
    resp = client.get("/api/health")
    assert resp.status_code == 200
    headers = resp.headers
    assert headers.get("X-Content-Type-Options") == "nosniff"
    assert headers.get("X-Frame-Options") == "DENY"
    assert headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "Content-Security-Policy" in headers

def test_sql_injection_resistance(client):
    """Verify parameterized ORM queries resist SQL injection attacks (Control 8 & 10)."""
    sqli_payloads = [
        "' OR '1'='1",
        "admin'--",
        "1; DROP TABLE users;--",
        "' UNION SELECT null, null, null--",
    ]
    for payload in sqli_payloads:
        resp = client.post("/api/auth/login", json={"username": payload, "password": "any"})
        # Should gracefully return 401 Unauthorized, never 500 SQL syntax error
        assert resp.status_code == 401
        assert "Invalid username or password" in resp.get_json()["error"]

def test_admin_role_enforcement_on_backend(client, alice_headers, admin_headers):
    """Verify that admin endpoints strictly require admin role (Control 4 & 6)."""
    # Standard user (Alice) attempts to view admin metrics -> 403 Forbidden
    user_resp = client.get("/api/admin/metrics", headers=alice_headers)
    assert user_resp.status_code == 403
    assert "Forbidden" in user_resp.get_json()["error"]

    # Admin user attempts to view admin metrics -> 200 OK
    admin_resp = client.get("/api/admin/metrics", headers=admin_headers)
    assert admin_resp.status_code == 200
    assert "total_users" in admin_resp.get_json()

def test_security_dashboard_endpoint(client):
    """Verify the 20-point Security Controls Dashboard API returns accurate statuses."""
    resp = client.get("/api/security/dashboard")
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["total_controls"] == 20
    assert data["implemented_controls"] == 20
    assert data["failed_tests"] == 0
    assert len(data["controls"]) == 20

    # Ensure all controls are marked Implemented or Tested
    for control in data["controls"]:
        assert control["status"] == "Implemented"
        assert control["state"] in ("Implemented", "Tested")

def test_verify_controls_post_endpoint(client):
    """Verify dynamic on-demand security controls testing endpoint."""
    resp = client.post("/api/security/verify-controls")
    assert resp.status_code == 200
    data = resp.get_json()
    assert "results" in data
    results = data["results"]
    for cid, res in results.items():
        assert res["pass"] is True, f"Security control {cid} failed verification: {res}"

