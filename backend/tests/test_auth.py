import pytest

def test_user_registration_success(client):
    """Test standard user registration with compliant credentials."""
    payload = {
        "username": "newuser",
        "email": "newuser@test.local",
        "password": "ValidPassword123!"
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 201
    data = resp.get_json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["username"] == "newuser"
    assert data["user"]["role"] == "user"

def test_user_registration_weak_password_rejected(client):
    """Test rejection of passwords failing complexity validation."""
    # Missing uppercase and numbers
    payload = {
        "username": "weakuser",
        "email": "weak@test.local",
        "password": "weakpassword"
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 400
    data = resp.get_json()
    assert "error" in data

def test_duplicate_registration_rejected(client):
    """Test rejection of duplicate username and email."""
    payload = {
        "username": "alice",
        "email": "another@test.local",
        "password": "ValidPassword123!"
    }
    resp = client.post("/api/auth/register", json=payload)
    assert resp.status_code == 409

def test_login_invalid_credentials_rejected(client):
    """Test that bad credentials return 401 without user enumeration leakage."""
    resp = client.post("/api/auth/login", json={"username": "alice", "password": "WrongPassword999!"})
    assert resp.status_code == 401
    assert "Invalid username or password" in resp.get_json()["error"]

def test_access_private_route_without_token(client):
    """Test accessing private route without JWT returns 401."""
    resp = client.get("/api/auth/profile")
    assert resp.status_code == 401

def test_token_refresh_flow(client):
    """Test token refresh mechanism."""
    login_resp = client.post("/api/auth/login", json={"username": "alice", "password": "AlicePass123!"})
    refresh_token = login_resp.get_json()["refresh_token"]

    resp = client.post(
        "/api/auth/refresh",
        headers={"Authorization": f"Bearer {refresh_token}"}
    )
    assert resp.status_code == 200
    assert "access_token" in resp.get_json()

