import pytest
from app.services.ssrf_validator import validate_url_for_ssrf

def test_ssrf_blocks_localhost():
    """Verify SSRF shield blocks localhost domain and loopback IP."""
    safe, reason, _ = validate_url_for_ssrf("http://localhost:5000/api/admin")
    assert not safe
    assert "Direct access to 'localhost' is blocked" in reason

    safe_ip, reason_ip, _ = validate_url_for_ssrf("http://127.0.0.1:8000/internal")
    assert not safe_ip
    assert "Loopback" in reason_ip or "blocked" in reason_ip

def test_ssrf_blocks_cloud_metadata():
    """Verify SSRF shield blocks AWS / GCP metadata endpoints."""
    safe, reason, _ = validate_url_for_ssrf("http://169.254.169.254/latest/meta-data/")
    assert not safe
    assert "blocked" in reason.lower()

    safe_gcp, reason_gcp, _ = validate_url_for_ssrf("http://metadata.google.internal/computeMetadata/v1/")
    assert not safe_gcp
    assert "blocked" in reason_gcp.lower()

def test_ssrf_blocks_private_subnets():
    """Verify SSRF shield blocks RFC 1918 subnets (10.x, 172.16.x, 192.168.x)."""
    cases = [
        "http://10.0.0.1/admin",
        "http://172.16.0.5:8080/metrics",
        "http://192.168.1.1/setup",
        "http://192.168.0.254:3000",
    ]
    for url in cases:
        safe, reason, _ = validate_url_for_ssrf(url)
        assert not safe, f"Failed to block private subnet: {url}"
        assert "blocked" in reason.lower()

def test_ssrf_blocks_non_http_schemes():
    """Verify SSRF shield rejects dangerous URI schemes (file, ftp, gopher, dict)."""
    schemes = [
        "file:///etc/passwd",
        "file:///C:/Windows/win.ini",
        "ftp://internal.repo/data",
        "gopher://127.0.0.1:70",
        "data:text/html;base64,PHNjcmlwdD4=",
    ]
    for uri in schemes:
        safe, reason, _ = validate_url_for_ssrf(uri)
        assert not safe, f"Failed to reject forbidden scheme: {uri}"
        assert "scheme" in reason.lower() or "syntax" in reason.lower()

def test_scan_endpoint_blocks_ssrf_attempt(client, alice_headers):
    """Test that POST /api/scans returns 400 when an SSRF target is submitted."""
    resp = client.post(
        "/api/scans",
        headers=alice_headers,
        json={"target_url": "http://169.254.169.254/secret-keys"}
    )
    assert resp.status_code == 400
    data = resp.get_json()
    assert "Security validation blocked destination" in data["error"]

