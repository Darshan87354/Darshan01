# NudgeShield — RESTful API Documentation

**Base URL**: `http://localhost:5000/api`  
**Authentication Scheme**: Bearer JWT (`Authorization: Bearer <token>`) or Extension API Key (`X-API-Key: <key>`)

---

## 1. Authentication Endpoints (`/api/auth`)

### 1.1 Register User
- **Method**: `POST`
- **Path**: `/api/auth/register`
- **Rate Limit**: 10 per minute
- **Request Body**:
  ```json
  {
    "username": "johndoe",
    "email": "john@example.com",
    "password": "SecurePassword123!"
  }
  ```
- **Response `201 Created`**:
  ```json
  {
    "message": "User registered successfully",
    "user": {
      "id": 1,
      "username": "johndoe",
      "email": "john@example.com",
      "role": "user",
      "api_key_configured": true
    },
    "access_token": "eyJhbGciOi...",
    "refresh_token": "eyJhbGciOi..."
  }
  ```

### 1.2 Login User
- **Method**: `POST`
- **Path**: `/api/auth/login`
- **Rate Limit**: 10 per minute
- **Request Body**:
  ```json
  {
    "username": "johndoe",
    "password": "SecurePassword123!"
  }
  ```
- **Response `200 OK`**:
  ```json
  {
    "message": "Login successful",
    "access_token": "eyJhbGciOi...",
    "refresh_token": "eyJhbGciOi...",
    "user": { ... }
  }
  ```

### 1.3 Refresh Token
- **Method**: `POST`
- **Path**: `/api/auth/refresh`
- **Headers**: `Authorization: Bearer <refresh_token>`
- **Response `200 OK`**:
  ```json
  {
    "access_token": "eyJhbGciOi..."
  }
  ```

### 1.4 Get User Profile
- **Method**: `GET`
- **Path**: `/api/auth/profile`
- **Headers**: `Authorization: Bearer <access_token>`
- **Response `200 OK`**:
  ```json
  {
    "user": {
      "id": 1,
      "username": "johndoe",
      "email": "john@example.com",
      "role": "user",
      "api_key": "ns_xxxxxxxxxxxxxxxx"
    }
  }
  ```

---

## 2. Scan Endpoints (`/api/scans`)

### 2.1 Trigger URL Scan (SSRF Protected)
- **Method**: `POST`
- **Path**: `/api/scans`
- **Headers**: `Authorization: Bearer <token>` or `X-API-Key: <key>`
- **Request Body**:
  ```json
  {
    "target_url": "https://www.example-booking.com/checkout"
  }
  ```
- **Response `201 Created`**:
  ```json
  {
    "id": 42,
    "user_id": 1,
    "target_url": "https://www.example-booking.com/checkout",
    "page_title": "Flight Checkout Page",
    "status": "completed",
    "risk_score": 68.5,
    "risk_level": "high",
    "total_detections": 3,
    "detections": [
      {
        "pattern_category": "False Urgency",
        "suspicious_text": "Only 1 ticket left at this price!",
        "evidence": "...Flight DEL-BLR. Only 1 ticket left at this price! Hurry, running out...",
        "explanation": "Artificial scarcity creates undue pressure to expedite checkout.",
        "confidence_score": 0.88,
        "severity": "medium",
        "detection_rule_code": "RULE_URGENCY_01"
      }
    ]
  }
  ```

### 2.2 Scan HTML Snippet
- **Method**: `POST`
- **Path**: `/api/scans/snippet`
- **Request Body**:
  ```json
  {
    "html_content": "<button>No thanks, I hate saving money</button>",
    "page_title": "Promo Modal",
    "source_url": "https://client-snippet.local"
  }
  ```

### 2.3 List Scans (Anti-IDOR Scoped)
- **Method**: `GET`
- **Path**: `/api/scans?page=1&per_page=15&q=flight`
- **Headers**: `Authorization: Bearer <token>`
- **Response `200 OK`**: Returns caller's own scans with pagination.

### 2.4 Get Scan Details (Anti-IDOR Protected)
- **Method**: `GET`
- **Path**: `/api/scans/{scan_id}`
- **Security**: Verifies ownership; non-owners receive `403 Forbidden`.

---

## 3. Reports Endpoints (`/api/reports`)

### 3.1 Download PDF Audit Report
- **Method**: `GET`
- **Path**: `/api/reports/{scan_id}/pdf`
- **Security**: Scoped ownership check.
- **Response**: `application/pdf` binary download stream.

### 3.2 Download CSV Export
- **Method**: `GET`
- **Path**: `/api/reports/{scan_id}/csv`
- **Response**: `text/csv` formatted data.

---

## 4. Security Operations Center (`/api/security`)

### 4.1 Security Dashboard Summary
- **Method**: `GET`
- **Path**: `/api/security/dashboard`
- **Response `200 OK`**:
  ```json
  {
    "total_controls": 20,
    "implemented_controls": 20,
    "tested_controls": 20,
    "failed_tests": 0,
    "controls": [ ... ],
    "security_events": [ ... ]
  }
  ```

### 4.2 Execute Live Diagnostics
- **Method**: `POST`
- **Path**: `/api/security/verify-controls`
- **Response `200 OK`**: Programmatic execution evidence.

---

## 5. Administrative Endpoints (`/api/admin`)
*All admin endpoints require `role: admin` in JWT identity; otherwise return `403 Forbidden`.*

- `GET /api/admin/metrics`: Platform aggregated stats.
- `GET /api/admin/users`: User management table.
- `PUT /api/admin/users/{user_id}`: Role & status updates.
- `GET /api/admin/rules`: List all 13 canonical rules + custom rules.
- `POST /api/admin/rules`: Add custom pattern matching regex.
- `DELETE /api/admin/rules/{rule_id}`: Remove custom rule.
- `GET /api/admin/activity-logs`: System audit trail.

