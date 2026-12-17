import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "nudgeshield-super-secret-dev-key-change-in-prod-2026")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "jwt-super-secret-nudgeshield-key-2026")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=int(os.getenv("JWT_ACCESS_EXPIRES_MINUTES", "60")))
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=int(os.getenv("JWT_REFRESH_EXPIRES_DAYS", "7")))
    
    # Database Configuration (Supports SQLite local & MySQL prod)
    # Default is sqlite for instant local run & test pass, MySQL for prod / docker
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{os.path.join(BASE_DIR, 'nudgeshield.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Request limits & security
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB max request payload
    CORS_ALLOWED_ORIGINS = os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,chrome-extension://*,moz-extension://*,extension://*"
    ).split(",")
    
    # Rate Limiting
    RATELIMIT_DEFAULT = os.getenv("RATELIMIT_DEFAULT", "120 per minute")
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    
    # Report generation storage path
    REPORTS_STORAGE_DIR = os.path.join(BASE_DIR, "storage", "reports")
    UPLOAD_STORAGE_DIR = os.path.join(BASE_DIR, "storage", "uploads")
    
    # Security header flag
    ENFORCE_HTTPS = os.getenv("ENFORCE_HTTPS", "false").lower() == "true"
    ENVIRONMENT = os.getenv("FLASK_ENV", "development")

class DevelopmentConfig(Config):
    DEBUG = True

class TestingConfig(Config):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=15)
    RATELIMIT_ENABLED = False

class ProductionConfig(Config):
    DEBUG = False
    TESTING = False
    ENFORCE_HTTPS = True

config_by_name = {
    "development": DevelopmentConfig,
    "testing": TestingConfig,
    "production": ProductionConfig,
    "default": DevelopmentConfig,
}
