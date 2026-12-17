import pytest
from app import create_app, db
from app.models import User, Scan, Detection

@pytest.fixture(scope="session")
def app():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        yield app
        db.drop_all()

@pytest.fixture(scope="function")
def client(app):
    with app.app_context():
        # Clean users between test functions
        User.query.delete()
        Scan.query.delete()
        Detection.query.delete()
        db.session.commit()

        # Seed standard users
        admin = User(username="admin", email="admin@test.local", role="admin")
        admin.set_password("AdminPass123!")
        admin.generate_api_key()

        alice = User(username="alice", email="alice@test.local", role="user")
        alice.set_password("AlicePass123!")
        alice.generate_api_key()

        bob = User(username="bob", email="bob@test.local", role="user")
        bob.set_password("BobPass123!")
        bob.generate_api_key()

        db.session.add_all([admin, alice, bob])
        db.session.commit()

        yield app.test_client()

@pytest.fixture
def auth_headers(client):
    """Helper to obtain JWT auth header for a user."""
    def _get_headers(username, password):
        resp = client.post("/api/auth/login", json={"username": username, "password": password})
        assert resp.status_code == 200, f"Login failed: {resp.data}"
        token = resp.get_json()["access_token"]
        return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    return _get_headers

@pytest.fixture
def admin_headers(auth_headers):
    return auth_headers("admin", "AdminPass123!")

@pytest.fixture
def alice_headers(auth_headers):
    return auth_headers("alice", "AlicePass123!")

@pytest.fixture
def bob_headers(auth_headers):
    return auth_headers("bob", "BobPass123!")

