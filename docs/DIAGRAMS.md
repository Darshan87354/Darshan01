# NudgeShield — Architectural, UML & Data Flow Diagrams

This document contains the complete diagrammatic specification for the NudgeShield platform, formatted in standard Mermaid notation.

---

## 1. System Architecture Diagram

```mermaid
graph TB
    subgraph ClientTiers["Client Presentation Layer"]
        WebSPA["React 18 SPA (Vite + Tailwind CSS)"]
        ChromeExt["Chrome Manifest V3 Extension (Popup + Content Script)"]
    end

    subgraph SecurityGateway["Security Perimeter & Gateway"]
        CORSGuard["Strict CORS Policy Whitelist"]
        RateLimiter["Flask-Limiter (10/min auth, 120/min global)"]
        SecHeaders["Hardened Security Headers (CSP, HSTS, X-Frame-Options)"]
        JWTFilter["JWT & Role Authorization Guard (@jwt_required, @admin_required)"]
        SSRFShield["SSRF Guard (DNS Resolver, RFC 1918 & Cloud Metadata Filter)"]
    end

    subgraph BackendServices["Flask Backend Application Core"]
        AuthSvc["Auth & API Key Management"]
        ScraperSvc["Safe Web Scraper & Stream Limiter"]
        RuleEngine["13-Category Dark Pattern Rule Engine"]
        RiskEngine["Weighted Risk & Recommendation Calculator"]
        ReportSvc["ReportLab PDF & CSV Generator"]
        AuditSvc["Security & Activity Audit Logger"]
    end

    subgraph DataStorage["Data & Storage Layer"]
        MySQL_DB[("Relational DB: users, scans, detections, rules, logs")]
        ReportVault["Encrypted Local Storage (/storage/reports)"]
    end

    WebSPA -->|HTTPS / REST API| SecurityGateway
    ChromeExt -->|Extension API / Sanitized DOM| SecurityGateway
    SecurityGateway --> JWTFilter
    JWTFilter --> AuthSvc
    JWTFilter --> ScraperSvc
    ScraperSvc --> SSRFShield
    SSRFShield -->|Safe Outbound Request| ExternalTarget["Target E-commerce Site"]
    ScraperSvc --> RuleEngine
    RuleEngine --> RiskEngine
    RiskEngine --> MySQL_DB
    ReportSvc --> ReportVault
    AuditSvc --> MySQL_DB
```

---

## 2. Data Flow Diagrams (DFD)

### 2.1 DFD Level 0 (Context Diagram)

```mermaid
graph LR
    Consumer["Web Consumer / Auditor"]
    Admin["System Administrator"]
    TargetWeb["Target E-Commerce Website"]
    System(("0.0 NudgeShield Platform"))

    Consumer -->|1. Submit Target URL / DOM| System
    Consumer -->|2. Register / Authenticate| System
    System -->|3. Risk Score, Detections & PDF Report| Consumer

    Admin -->|4. Manage Rules & User Roles| System
    System -->|5. Security Dashboard Telemetry & Audit Logs| Admin

    System -->|6. Safe SSRF-Checked HTTP GET| TargetWeb
    TargetWeb -->|7. Sanitized HTML Page Stream| System
```

### 2.2 DFD Level 1 (Functional Decomposition)

```mermaid
graph TD
    User(["Auditor / User"])
    DS1[("D1: Users Store")]
    DS2[("D2: Scans & Detections")]
    DS3[("D3: Detection Rules")]
    DS4[("D4: Audit Logs")]

    P1("1.0 Authenticate & Authorize")
    P2("2.0 Validate & Filter URL (SSRF)")
    P3("3.0 Fetch & Sanitize Page DOM")
    P4("4.0 Evaluate Dark Patterns (13 Rules)")
    P5("5.0 Calculate Weighted Risk Profile")
    P6("6.0 Generate PDF / CSV Audit Report")

    User -->|Credentials| P1
    P1 <-->|Verify Hash / Issue JWT| DS1

    User -->|Target URL| P2
    P2 -->|Validated Safe Host| P3
    TargetSite["Target E-Commerce Site"] <-->|Safe Stream Request| P3

    P3 -->|Extracted Corpus| P4
    DS3 -->|Active Regex Heuristics| P4
    P4 -->|Raw Detections| P5
    P5 -->|Risk Score & Summary| DS2
    DS2 -->|Scan Data| P6
    P6 -->|Downloadable PDF/CSV| User

    P1 & P2 & P4 -.->|Event Audit| DS4
```

### 2.3 DFD Level 2 (Detection & SSRF Subsystem)

```mermaid
graph TD
    InURL["Incoming URL"]
    P21["2.1 Parse URI Scheme & Syntax"]
    P22["2.2 DNS Resolution (IPv4/IPv6)"]
    P23["2.3 Subnet Blocklist Validation"]
    P24["2.4 Hop-by-Hop Redirect Re-validator"]
    SafeTarget["Safe External Endpoint"]
    SecLog[("D4: Security Events")]

    InURL --> P21
    P21 -->|Valid HTTP/HTTPS| P22
    P21 -->|Blocked Scheme| SecLog
    P22 -->|Resolved IP List| P23
    P23 -->|Blocked RFC 1918 / Cloud Metadata| SecLog
    P23 -->|Safe Public IP| P24
    P24 -->|Redirect Follow Check| P22
    P24 -->|Authorized Destination| SafeTarget
```

---

## 3. Use Case Diagram

```mermaid
graph LR
    UserAct(("Standard Auditor / User"))
    AdminAct(("Platform Administrator"))

    subgraph UseCases["NudgeShield Functional Boundary"]
        UC1(["Register & Authenticate (JWT)"])
        UC2(["Submit URL for Safe Audit"])
        UC3(["Submit Direct HTML / DOM Snippet"])
        UC4(["Pair Chrome Extension via API Key"])
        UC5(["Inspect Categorized Dark Patterns"])
        UC6(["Download Signed PDF & CSV Reports"])
        UC7(["Manage Personal Profile"])
        UC8(["Review Live Security Controls SOC"])
        UC9(["Run Security Self-Diagnostics"])
        UC10(["Manage User Roles & Status"])
        UC11(["Create & Edit Detection Rules"])
        UC12(["Inspect System Activity Trails"])
    end

    UserAct --> UC1
    UserAct --> UC2
    UserAct --> UC3
    UserAct --> UC4
    UserAct --> UC5
    UserAct --> UC6
    UserAct --> UC7
    UserAct --> UC8
    UserAct --> UC9

    AdminAct --> UC1
    AdminAct --> UC8
    AdminAct --> UC9
    AdminAct --> UC10
    AdminAct --> UC11
    AdminAct --> UC12
```

---

## 4. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USER ||--o{ SCAN : initiates
    USER ||--o{ REPORT : owns
    USER ||--o{ ACTIVITY_LOG : triggers
    SCAN ||--|{ DETECTION : contains
    SCAN ||--o| REPORT : produces
    DETECTION_RULE ||--o{ DETECTION : identifies

    USER {
        int id PK
        string username "unique, indexed"
        string email "unique, indexed"
        string password_hash
        string role "user, admin"
        boolean is_active
        string api_key "unique, indexed"
        datetime created_at
        datetime updated_at
    }

    SCAN {
        int id PK
        int user_id FK "indexed"
        string target_url
        string scan_type "url, dom_snippet, extension"
        string status "pending, completed, failed"
        float risk_score "0.0 - 100.0"
        string risk_level "safe, low, medium, high, critical"
        string page_title
        int total_detections
        datetime created_at
        datetime completed_at
    }

    DETECTION {
        int id PK
        int scan_id FK "indexed"
        int rule_id FK "nullable"
        string pattern_category "indexed"
        text suspicious_text
        text evidence
        text explanation
        float confidence_score
        string severity
        string detection_rule_code
        datetime created_at
    }

    DETECTION_RULE {
        int id PK
        string rule_code "unique, indexed"
        string name
        string category "indexed"
        text pattern_regex
        text explanation_template
        float severity_weight
        float default_confidence
        boolean is_active
        boolean is_builtin
    }

    REPORT {
        int id PK
        int scan_id FK "unique, indexed"
        int user_id FK "indexed"
        string report_uuid "unique"
        string title
        string pdf_filename
        string csv_filename
        datetime created_at
    }

    ACTIVITY_LOG {
        int id PK
        int user_id FK
        string action
        text details
        string ip_address
        datetime created_at
    }

    SECURITY_EVENT {
        int id PK
        string event_type "indexed"
        string severity
        string source_ip
        string target_endpoint
        text payload_sample
        string mitigation_applied
        datetime created_at
    }
```

---

## 5. Sequence Diagram (Scan Flow & Extension Flow)

```mermaid
sequenceDiagram
    autonumber
    actor User as Auditor / Browser Extension
    participant Web as React Web SPA / Popup
    participant API as Flask Gateway (Auth & Limiter)
    participant SSRF as SSRF Guard
    participant Engine as Detection Engine
    participant DB as MySQL / SQLite

    User->>Web: Input URL / Click "Scan Active Tab"
    Web->>API: POST /api/scans (Bearer JWT / X-API-Key)
    API->>API: Verify Token & Check Rate Limits
    API->>SSRF: validate_url_for_ssrf(url)
    alt Destination IP is Private or Metadata
        SSRF-->>API: Blocked (127.0.0.1 / 169.254.x)
        API->>DB: Log SecurityEvent ("ssrf_blocked")
        API-->>Web: HTTP 400 Destination Blocked
    else Destination is Public & Safe
        SSRF-->>API: Safe to proceed
        API->>API: Fetch webpage (Cap 5MB, 5s timeout)
        API->>Engine: detect_dark_patterns(extracted_dom)
        Engine->>Engine: Match 13 categories & compute confidence
        Engine->>API: Return detections list
        API->>API: calculate_risk_profile()
        API->>DB: Persist Scan & Detection rows
        DB-->>API: Saved successfully
        API-->>Web: HTTP 201 Scan Results with Risk Profile
        Web-->>User: Render Interactive Findings & Risk Gauge
    end
```

---

## 6. Activity Diagram (Scan Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> SubmitRequest
    SubmitRequest --> ValidateAuthentication
    ValidateAuthentication --> Unauthorized: Invalid Token / API Key
    Unauthorized --> [*]

    ValidateAuthentication --> CheckSSRF: Valid Auth Token
    CheckSSRF --> BlockDestination: Loopback, Private IP, Cloud Metadata
    BlockDestination --> LogSecurityEvent
    LogSecurityEvent --> [*]

    CheckSSRF --> FetchPage: Public Domain Validated
    FetchPage --> HandleTimeout: Read Timeout / Network Err
    HandleTimeout --> RecordFailure --> [*]

    FetchPage --> ParseDOM: Stream < 5MB Received
    ParseDOM --> RuleMatching: Extract Text & Buttons
    RuleMatching --> ComputeRiskScore: Evaluate 13 Pattern Rules
    ComputeRiskScore --> SaveToDatabase: Assign Risk Tier (Safe..Critical)
    SaveToDatabase --> RenderReport: Return JSON & Update UI
    RenderReport --> ExportPDF_CSV: User Clicks Export
    ExportPDF_CSV --> [*]
```

---

## 7. Class Diagram (Backend Architecture)

```mermaid
classDiagram
    class User {
        +int id
        +string username
        +string email
        +string password_hash
        +string role
        +string api_key
        +set_password(password)
        +check_password(password) bool
        +generate_api_key() string
        +to_dict() dict
    }

    class Scan {
        +int id
        +int user_id
        +string target_url
        +string scan_type
        +string status
        +float risk_score
        +string risk_level
        +int total_detections
        +to_dict() dict
    }

    class Detection {
        +int id
        +int scan_id
        +string pattern_category
        +string suspicious_text
        +string evidence
        +string explanation
        +float confidence_score
        +string severity
        +string detection_rule_code
        +to_dict() dict
    }

    class SSRFValidator {
        +is_ip_blocked(ip) tuple
        +validate_url_for_ssrf(url) tuple
    }

    class DetectionEngine {
        +detect_dark_patterns(data, rules) list
        +extract_evidence_snippet(text, start, end) string
    }

    class RiskCalculator {
        +calculate_risk_profile(detections) dict
    }

    class ReportGenerator {
        +generate_pdf_report(scan_data, user) string
        +generate_csv_report(scan_data) string
    }

    User "1" --> "*" Scan : owns
    Scan "1" --> "*" Detection : contains
    DetectionEngine ..> Detection : produces
    RiskCalculator ..> Scan : scores
    ReportGenerator ..> Scan : documents
    SSRFValidator ..> Scan : guards
```

