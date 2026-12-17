import os
import json
import hmac
import hashlib
import pytest
from app.services.detection_engine import detect_dark_patterns, FOUR_CORE_CATEGORIES
from app.services.risk_calculator import calculate_risk_profile
from app.services.webhook_service import sign_webhook_payload, verify_webhook_signature

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def test_four_category_detection_and_evidence():
    """Phase 2 & 3: Verify 4-category mapping, evidence snippets, and mitigation advice."""
    sample_data = {
        "title": "Demo Product Listing",
        "source_url": "https://example-shop.in/product",
        "full_text": (
            "Hurry, only 1 left in stock! Deal ends in 02:30 minutes! "
            "Convenience fee ₹199 added at checkout. "
            "No thanks, I hate saving money."
        ),
        "located_segments": [
            {"text": "Hurry, only 1 left in stock!", "location": "Product Buy Box", "tag": "div"},
            {"text": "Convenience fee ₹199 added at checkout.", "location": "Checkout Surcharges", "tag": "p"},
            {"text": "No thanks, I hate saving money.", "location": "Modal Dialog", "tag": "button"},
        ],
        "interactive_elements": [],
    }
    detections = detect_dark_patterns(sample_data)
    assert len(detections) >= 3
    for d in detections:
        assert d["core_category"] in FOUR_CORE_CATEGORIES
        assert d.get("evidence")
        assert d.get("explanation")
        assert d.get("page_location")
        assert d.get("mitigation_advice")

    profile = calculate_risk_profile(detections)
    assert "four_category_breakdown" in profile
    assert set(profile["four_category_breakdown"].keys()) == set(FOUR_CORE_CATEGORIES.keys())


def test_cross_browser_extension_manifests_and_packaging():
    """Phase 4 & 5: Validate Chrome, Microsoft Edge, and Firefox manifests & packager."""
    ext_dir = os.path.join(PROJECT_ROOT, "extension")
    for fname in ("manifest.json", "manifest.edge.json", "manifest.firefox.json"):
        path = os.path.join(ext_dir, fname)
        assert os.path.exists(path), f"Missing {fname}"
        with open(path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        assert manifest["manifest_version"] == 3
        assert "activeTab" in manifest["permissions"]
        if fname == "manifest.firefox.json":
            assert "gecko" in manifest["browser_specific_settings"]

    # Verify cross-browser API shim usage in extension JS
    for js_file in ("content.js", "background.js", "popup.js"):
        with open(os.path.join(ext_dir, js_file), "r", encoding="utf-8") as f:
            content = f.read()
        assert "globalThis.browser || globalThis.chrome" in content

    # Run packager and check generated archives
    import sys
    sys.path.insert(0, ext_dir)
    import package_extensions
    archives = package_extensions.build_all()
    assert os.path.exists(archives["chrome"])
    assert os.path.exists(archives["edge"])
    assert os.path.exists(archives["firefox"])


def test_analytics_overview_and_pdf_export(client, alice_headers):
    """Phase 6: Verify analytics aggregation and executive PDF export."""
    # Create a sample snippet scan first
    client.post(
        "/api/scans/snippet",
        headers=alice_headers,
        json={
            "html_content": "<div>Hurry! Only 2 left in stock! Convenience fee ₹150 added at checkout.</div>",
            "page_title": "Analytics Test Store",
            "source_url": "https://analytics-shop.example.com/item",
        },
    )

    res = client.get("/api/analytics/overview", headers=alice_headers)
    assert res.status_code == 200
    data = res.get_json()
    assert data["summary"]["total_scans"] >= 1
    assert "four_category_counts" in data
    assert "top_domains" in data

    pdf_res = client.get("/api/analytics/export/pdf", headers=alice_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.mimetype == "application/pdf"
    assert pdf_res.data.startswith(b"%PDF-")


def test_mobile_app_cross_platform_config():
    """Phase 7: Verify Android and iOS React Native Expo configurations."""
    mobile_dir = os.path.join(PROJECT_ROOT, "mobile")
    with open(os.path.join(mobile_dir, "app.json"), "r", encoding="utf-8") as f:
        app_cfg = json.load(f)
    expo = app_cfg["expo"]
    assert expo["ios"]["bundleIdentifier"] == "com.nudgeshield.inspector"
    assert expo["android"]["package"] == "com.nudgeshield.inspector"
    assert os.path.exists(os.path.join(mobile_dir, "eas.json"))
    assert os.path.exists(os.path.join(mobile_dir, "App.js"))


def test_developer_api_and_webhook_hmac_security(client, alice_headers):
    """Phase 8: Verify Developer API v1, API-Key auth, batch SSRF shield, and HMAC webhooks."""
    # 1. Public OpenAPI spec
    spec_res = client.get("/api/v1/openapi.json")
    assert spec_res.status_code == 200
    assert spec_res.get_json()["openapi"] == "3.0.3"

    # 2. Fetch user's personal API key from /api/auth/profile
    me_res = client.get("/api/auth/profile", headers=alice_headers)
    assert me_res.status_code == 200
    api_key = me_res.get_json()["user"]["api_key"]
    assert api_key

    api_key_headers = {"X-API-Key": api_key}

    # 3. Developer info via X-API-Key
    info_res = client.get("/api/v1/developer/info", headers=api_key_headers)
    assert info_res.status_code == 200
    assert len(info_res.get_json()["four_core_categories"]) == 4

    # 4. Analyze HTML via X-API-Key
    html_res = client.post(
        "/api/v1/analyze/html",
        headers=api_key_headers,
        json={"html_content": "<p>Hurry, only 1 left! No thanks, I hate saving money.</p>", "persist": False},
    )
    assert html_res.status_code == 200
    assert html_res.get_json()["total_detections"] >= 2

    # 5. Batch URL endpoint blocks SSRF destinations
    batch_res = client.post(
        "/api/v1/analyze/batch",
        headers=api_key_headers,
        json={"urls": ["http://127.0.0.1:5000/secret", "http://169.254.169.254/latest/meta-data/"]},
    )
    assert batch_res.status_code == 200
    for item in batch_res.get_json()["results"]:
        assert item["status"] == "blocked"

    # 6. Webhook SSRF protection blocks localhost registration
    bad_wh = client.post(
        "/api/v1/webhooks",
        headers=api_key_headers,
        json={"name": "Internal SSRF Test", "target_url": "http://127.0.0.1:8080/hook"},
    )
    assert bad_wh.status_code == 400

    # 7. Register valid public external webhook & verify HMAC-SHA256 signature (Control 17)
    good_wh = client.post(
        "/api/v1/webhooks",
        headers=api_key_headers,
        json={"name": "External SIEM", "target_url": "https://93.184.216.34/nudgeshield-webhook"},
    )
    assert good_wh.status_code == 201
    wh_data = good_wh.get_json()["webhook"]
    wh_id = wh_data["id"]
    secret = wh_data["secret_token"]

    sample_payload = {"event": "scan.completed", "risk_score": 78.5}
    raw_bytes = json.dumps(sample_payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    valid_sig = sign_webhook_payload(raw_bytes, secret)
    assert verify_webhook_signature(raw_bytes, secret, valid_sig) is True
    assert verify_webhook_signature(raw_bytes, secret, "sha256=invalid") is False

    verify_res = client.post(
        f"/api/v1/webhooks/{wh_id}/verify-signature",
        headers=api_key_headers,
        json={"payload": sample_payload, "signature": valid_sig},
    )
    assert verify_res.status_code == 200
    assert verify_res.get_json()["valid"] is True


def test_reports_pdf_and_csv_escape_html_and_metadata(client, alice_headers):
    """Verify /api/reports/<id>, /pdf, and /csv safely handle HTML tags and query ampersands."""
    create_res = client.post(
        "/api/scans/snippet",
        headers=alice_headers,
        json={
            "html_content": "<div><b>Hurry! Only 1 left in stock! &nbsp; Convenience fee ₹199 added.</b></div>",
            "page_title": "Shoes & Deals <2026>",
            "source_url": "https://shop.example.com/item?pid=1&copy=2",
        },
    )
    assert create_res.status_code == 201
    scan_id = create_res.get_json()["id"]

    meta_res = client.get(f"/api/reports/{scan_id}", headers=alice_headers)
    assert meta_res.status_code == 200

    pdf_res = client.get(f"/api/reports/{scan_id}/pdf", headers=alice_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.mimetype == "application/pdf"
    assert pdf_res.data.startswith(b"%PDF-")

    csv_res = client.get(f"/api/reports/{scan_id}/csv", headers=alice_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.mimetype
