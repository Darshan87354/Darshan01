import os
from app import create_app, db
from app.models import User

env_name = os.getenv("FLASK_ENV", "development")
app = create_app(env_name)

def seed_default_admin():
    """Seeds default demo admin and demo user accounts for immediate testing."""
    with app.app_context():
        # Check if admin exists
        admin = User.query.filter_by(username="admin").first()
        if not admin:
            admin = User(
                username="admin",
                email="admin@nudgeshield.local",
                role="admin",
                is_active=True
            )
            admin.set_password("AdminSecurePass123!")
            admin.generate_api_key()
            db.session.add(admin)

        # Check if demo user exists
        demo_user = User.query.filter_by(username="demouser").first()
        if not demo_user:
            demo_user = User(
                username="demouser",
                email="demo@nudgeshield.local",
                role="user",
                is_active=True
            )
            demo_user.set_password("UserSecurePass123!")
            demo_user.generate_api_key()
            db.session.add(demo_user)

        try:
            db.session.commit()
            print("Default admin and demo user verified.")
        except Exception as e:
            db.session.rollback()

if __name__ == "__main__":
    seed_default_admin()
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "True").lower() == "true"
    print(f"Starting NudgeShield API on port {port} (debug={debug})...")
    app.run(host="0.0.0.0", port=port, debug=debug)

