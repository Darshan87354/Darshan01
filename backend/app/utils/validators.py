import re
from marshmallow import Schema, fields, validate, validates, ValidationError

class RegisterSchema(Schema):
    username = fields.String(
        required=True,
        validate=[
            validate.Length(min=3, max=30),
            validate.Regexp(r"^[a-zA-Z0-9_.-]+$", error="Username may only contain letters, numbers, underscores, and dashes")
        ]
    )
    email = fields.Email(required=True, validate=validate.Length(max=120))
    password = fields.String(required=True, validate=validate.Length(min=8, max=128))

    @validates("password")
    def validate_password_strength(self, value, **kwargs):
        if not re.search(r"[A-Z]", value):
            raise ValidationError("Password must contain at least one uppercase letter.")
        if not re.search(r"[a-z]", value):
            raise ValidationError("Password must contain at least one lowercase letter.")
        if not re.search(r"[0-9]", value):
            raise ValidationError("Password must contain at least one digit.")

class LoginSchema(Schema):
    username = fields.String(required=True, validate=validate.Length(min=1, max=120))
    password = fields.String(required=True, validate=validate.Length(min=1, max=128))

class ChangePasswordSchema(Schema):
    current_password = fields.String(required=True)
    new_password = fields.String(required=True, validate=validate.Length(min=8, max=128))

    @validates("new_password")
    def validate_new_password_strength(self, value, **kwargs):
        if not re.search(r"[A-Z]", value):
            raise ValidationError("Password must contain at least one uppercase letter.")
        if not re.search(r"[a-z]", value):
            raise ValidationError("Password must contain at least one lowercase letter.")
        if not re.search(r"[0-9]", value):
            raise ValidationError("Password must contain at least one digit.")

class UrlScanSchema(Schema):
    target_url = fields.Url(
        required=True,
        schemes={"http", "https"},
        error_messages={"invalid": "A valid HTTP or HTTPS URL must be provided"}
    )
    scan_type = fields.String(
        load_default="url",
        validate=validate.OneOf(["url", "dom_snippet", "extension"])
    )

class SnippetScanSchema(Schema):
    html_content = fields.String(
        required=True,
        validate=validate.Length(min=1, max=500000),  # Max 500KB snippet
        error_messages={"invalid": "HTML content cannot be empty"}
    )
    page_title = fields.String(load_default="Direct HTML Snippet Scan", validate=validate.Length(max=256))
    source_url = fields.String(load_default="https://client-snippet.local", validate=validate.Length(max=2048))

class RuleCreateSchema(Schema):
    rule_code = fields.String(
        required=True,
        validate=[
            validate.Length(min=4, max=64),
            validate.Regexp(r"^RULE_[A-Z0-9_]+$", error="Rule code must be uppercase alphanumeric starting with RULE_")
        ]
    )
    name = fields.String(required=True, validate=validate.Length(min=3, max=128))
    category = fields.String(required=True, validate=validate.Length(min=3, max=64))
    pattern_regex = fields.String(required=True, validate=validate.Length(min=3, max=1000))
    description = fields.String(required=True, validate=validate.Length(min=5, max=1000))
    explanation_template = fields.String(required=True, validate=validate.Length(min=5, max=1000))
    severity_weight = fields.Float(load_default=1.0, validate=validate.Range(min=0.1, max=5.0))
    default_confidence = fields.Float(load_default=0.85, validate=validate.Range(min=0.1, max=1.0))
    is_active = fields.Boolean(load_default=True)

