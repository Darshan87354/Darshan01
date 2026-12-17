/**
 * NudgeShield Cross-Browser Background Worker (Chrome MV3, Edge MV3, Firefox WebExtensions)
 */

const extApi = globalThis.browser || globalThis.chrome;
const actionApi = extApi.action || extApi.browserAction;
const DEFAULT_API_BASE = "http://localhost:5000";

function getStorage(keys) {
  return new Promise((resolve) => {
    extApi.storage.local.get(keys, (res) => resolve(res || {}));
  });
}

function setStorage(obj) {
  return new Promise((resolve) => {
    extApi.storage.local.set(obj, () => resolve());
  });
}

extApi.runtime.onInstalled.addListener(async () => {
  console.log("NudgeShield cross-browser extension installed successfully.");
  const res = await getStorage(["apiBaseUrl"]);
  if (!res.apiBaseUrl) {
    await setStorage({ apiBaseUrl: DEFAULT_API_BASE });
  }
});

// Message listener for popup requests
extApi.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request && request.action === "SEND_SCAN_TO_BACKEND") {
    handleScanRequest(request.pageData)
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true; // Keep async response channel open
  }
  return false;
});

async function handleScanRequest(pageData) {
  const storage = await getStorage(["apiKey", "jwtToken", "apiBaseUrl"]);
  const baseUrl = storage.apiBaseUrl || DEFAULT_API_BASE;
  const apiKey = storage.apiKey || "";
  const jwtToken = storage.jwtToken || "";

  if (!apiKey && !jwtToken) {
    throw new Error("No authentication configured. Please pair with your NudgeShield account in Settings.");
  }

  const headers = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["X-API-Key"] = apiKey;
  } else if (jwtToken) {
    headers["Authorization"] = `Bearer ${jwtToken}`;
  }

  const body = {
    html_content: pageData.sanitized_html || pageData.full_text || "",
    page_title: pageData.title || "Extension Tab Scan",
    source_url: pageData.source_url || "",
  };

  const response = await fetch(`${baseUrl}/api/scans/snippet`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `Scan request failed with HTTP ${response.status}`);
  }

  const result = await response.json();

  // Update badge on active tab across Chrome, Edge, and Firefox
  if (actionApi) {
    if (result.total_detections > 0) {
      actionApi.setBadgeText({ text: String(result.total_detections) });
      actionApi.setBadgeBackgroundColor({
        color: result.risk_level === "critical" || result.risk_level === "high" ? "#dc2626" : "#ca8a04",
      });
    } else {
      actionApi.setBadgeText({ text: "0" });
      actionApi.setBadgeBackgroundColor({ color: "#16a34a" });
    }
  }

  return result;
}

