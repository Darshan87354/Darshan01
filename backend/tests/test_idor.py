import pytest

def test_idor_cross_user_scan_access_forbidden(client, alice_headers, bob_headers, admin_headers):
    """
    Test IDOR protection:
    1. Alice creates a snippet scan.
    2. Bob attempts to access Alice's scan by ID -> Must be rejected with 403.
    3. Bob attempts to delete Alice's scan -> Must be rejected with 403.
    4. Bob attempts to download Alice's report -> Must be rejected with 403.
    5. Admin can access scan for governance -> Allowed with 200.
    """
    # 1. Alice creates a scan
    snippet_payload = {
        "html_content": "<p>Only 1 ticket left at this price! Hurry, 10 people viewing this deal.</p>",
        "page_title": "Alice Private Flight Booking",
        "source_url": "https://booking.example.com/flight-101"
    }
    create_resp = client.post("/api/scans/snippet", headers=alice_headers, json=snippet_payload)
    assert create_resp.status_code == 201
    scan_id = create_resp.get_json()["id"]

    # 2. Alice views her own scan -> 200 OK
    alice_get = client.get(f"/api/scans/{scan_id}", headers=alice_headers)
    assert alice_get.status_code == 200
    assert alice_get.get_json()["id"] == scan_id

    # 3. Bob attempts to access Alice's scan -> 403 Forbidden
    bob_get = client.get(f"/api/scans/{scan_id}", headers=bob_headers)
    assert bob_get.status_code == 403
    assert "Forbidden" in bob_get.get_json()["error"]

    # 4. Bob attempts to download Alice's PDF report -> 403 Forbidden
    bob_pdf = client.get(f"/api/reports/{scan_id}/pdf", headers=bob_headers)
    assert bob_pdf.status_code == 403

    # 5. Bob attempts to delete Alice's scan -> 403 Forbidden
    bob_delete = client.get(f"/api/scans/{scan_id}", headers=bob_headers)
    assert bob_delete.status_code == 403

    # 6. Admin accesses Alice's scan -> 200 OK
    admin_get = client.get(f"/api/scans/{scan_id}", headers=admin_headers)
    assert admin_get.status_code == 200

def test_user_scan_listing_isolation(client, alice_headers, bob_headers):
    """Verify that GET /api/scans returns only the caller's own scans."""
    # Alice creates a scan
    client.post("/api/scans/snippet", headers=alice_headers, json={
        "html_content": "<p>Hurry! Only 2 items remaining in stock.</p>",
        "page_title": "Alice Item"
    })

    # Bob creates a scan
    client.post("/api/scans/snippet", headers=bob_headers, json={
        "html_content": "<p>Standard checkout without dark patterns.</p>",
        "page_title": "Bob Clean Item"
    })

    # Alice views her list
    alice_list = client.get("/api/scans", headers=alice_headers).get_json()["scans"]
    assert len(alice_list) == 1
    assert alice_list[0]["page_title"] == "Alice Item"

    # Bob views his list
    bob_list = client.get("/api/scans", headers=bob_headers).get_json()["scans"]
    assert len(bob_list) == 1
    assert bob_list[0]["page_title"] == "Bob Clean Item"

