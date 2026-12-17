# NudgeShield — Installation & Deployment Guide

This guide details the step-by-step procedure to set up, configure, and execute NudgeShield across local developer environments and containerized Docker production.

---

## 1. Prerequisites
- **Python**: Version 3.10+ (tested on Python 3.14)
- **Node.js**: Version 18.x or 20.x
- **Browser**: Google Chrome, Brave, or Microsoft Edge (Manifest V3 compatible)
- *(Optional)* **Docker & Docker Compose**: For containerized deployment

---

## 2. Quick Local Setup (Zero-Configuration SQLite)

### Step 2.1 — Clone / Open Project
Open a terminal in the root workspace directory:
```bash
cd "c:\Users\Dharshan\PROJET DEMO"
```

### Step 2.2 — Backend Setup
1. Install Python dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
2. Start Flask Backend:
   ```bash
   python backend/run.py
   ```
   *The backend starts at `http://localhost:5000` and automatically seeds:*
   - **Admin Account**: `admin` / `AdminSecurePass123!`
   - **Demo User**: `demouser` / `UserSecurePass123!`
   - **13 Canonical Detection Rules** in `nudgeshield.db`.

### Step 2.3 — Frontend Setup
In a second terminal window:
1. Navigate to frontend:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start Vite Development Server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## 3. Chrome Browser Extension Setup

1. Open your Chromium-based browser (Chrome / Brave / Edge).
2. Navigate to: `chrome://extensions`
3. Enable the **"Developer mode"** toggle in the top-right corner.
4. Click **"Load unpacked"**.
5. Select the `extension/` folder located inside the project directory:
   ```
   c:\Users\Dharshan\PROJET DEMO\extension
   ```
6. The **NudgeShield** extension icon will now appear in your browser toolbar!
7. **Pairing with your account**:
   - Log into `http://localhost:5173`
   - Navigate to the **Profile** page and click **"Generate Extension Token"**
   - Click the extension icon in your toolbar, switch to **Settings**, and paste your API key.

---

## 4. Running the Automated Security Test Suite

Execute the comprehensive 28-test automated test suite verifying auth, SSRF defense, Anti-IDOR, SQLi resistance, security headers, and the 13 dark pattern categories:
```bash
python -m pytest -v
```
All 28 tests will execute against an isolated in-memory test database and produce 100% verified results.

---

## 5. Production Docker Deployment (MySQL 8 + Nginx)

To run the complete production multi-container stack with MySQL 8:
```bash
docker compose up --build -d
```
- **Web Portal**: `http://localhost` (Port 80)
- **Backend API**: `http://localhost:5000`
- **MySQL Database**: `localhost:3306`

To shut down containers:
```bash
docker compose down
```

