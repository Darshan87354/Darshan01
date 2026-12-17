# NudgeShield Cross-Platform Deployment & Operations Guide (Phases 1–9)

## 1. Web Application & Core Backend (Docker + MySQL)
Launch the production web stack (MySQL 8.0 + Flask API + Nginx React Frontend):
```bash
docker compose up --build -d
```
- Web App: `http://localhost`
- API Health: `http://localhost:5000/api/health`

## 2. Browser Extensions (Chrome, Microsoft Edge & Firefox)
Generate distributable archives for all three browsers:
```bash
python extension/package_extensions.py
```
Outputs in `extension/dist/`:
- **Google Chrome**: `extension/dist/chrome/` (or `nudgeshield-chrome.zip`) -> Load unpacked in `chrome://extensions`
- **Microsoft Edge**: `extension/dist/edge/` (or `nudgeshield-edge.zip`) -> Load unpacked in `edge://extensions`
- **Mozilla Firefox**: `extension/dist/firefox/` (or `nudgeshield-firefox.xpi`) -> Load Temporary Add-on in `about:debugging#/runtime/this-firefox`

## 3. Android & iOS Mobile Applications (`mobile/`)
```bash
cd mobile
npm install
npx expo start --android   # Android Emulator
npx expo start --ios       # iOS Simulator (macOS)
```
For production store binaries (`.aab` / `.ipa`):
```bash
eas build --platform all --profile production
```

## 4. Developer API & Webhooks (`/api/v1`)
- **OpenAPI Spec**: `GET /api/v1/openapi.json`
- **Authenticate**: Pass `X-API-Key: <your-key>` or `Authorization: Bearer <jwt>`
- **Analyze URL**: `POST /api/v1/analyze/url`
- **Analyze HTML**: `POST /api/v1/analyze/html`
- **Batch Audit**: `POST /api/v1/analyze/batch`
- **Webhooks**: `POST /api/v1/webhooks` (SSRF-protected, signed via `X-NudgeShield-Signature: sha256=...`)
- **SDKs**: `sdk/python/nudgeshield_client.py` and `sdk/javascript/nudgeshield.js`
