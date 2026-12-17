const extApi = globalThis.browser || globalThis.chrome;

function storageGet(keys) {
  return new Promise((resolve) => extApi.storage.local.get(keys, (res) => resolve(res || {})));
}

function storageSet(obj) {
  return new Promise((resolve) => extApi.storage.local.set(obj, () => resolve()));
}

function queryActiveTab() {
  return new Promise((resolve) => extApi.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs || [])));
}

function sendTabMessage(tabId, payload) {
  return new Promise((resolve) => {
    try {
      extApi.tabs.sendMessage(tabId, payload, (res) => {
        if (extApi.runtime.lastError) {
          resolve(null);
        } else {
          resolve(res);
        }
      });
    } catch (_) {
      resolve(null);
    }
  });
}

function sendRuntimeMessage(payload) {
  return new Promise((resolve, reject) => {
    try {
      extApi.runtime.sendMessage(payload, (res) => {
        if (extApi.runtime.lastError) {
          reject(new Error(extApi.runtime.lastError.message));
        } else {
          resolve(res);
        }
      });
    } catch (err) {
      reject(err);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  // Elements
  const tabScanBtn = document.getElementById("tabScanBtn");
  const tabSettingsBtn = document.getElementById("tabSettingsBtn");
  const tabScan = document.getElementById("tabScan");
  const tabSettings = document.getElementById("tabSettings");
  const startScanBtn = document.getElementById("startScanBtn");
  const currentUrlDisplay = document.getElementById("currentUrlDisplay");
  const connectionStatus = document.getElementById("connectionStatus");
  const loadingState = document.getElementById("loadingState");
  const resultsArea = document.getElementById("resultsArea");
  const errorState = document.getElementById("errorState");
  const errorMessage = document.getElementById("errorMessage");
  const riskScoreDisplay = document.getElementById("riskScoreDisplay");
  const riskLevelBadge = document.getElementById("riskLevelBadge");
  const riskSummaryText = document.getElementById("riskSummaryText");
  const detectionsCount = document.getElementById("detectionsCount");
  const detectionsList = document.getElementById("detectionsList");
  const viewFullReportLink = document.getElementById("viewFullReportLink");
  const backendUrlInput = document.getElementById("backendUrlInput");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const saveSettingsBtn = document.getElementById("saveSettingsBtn");
  const settingsFeedback = document.getElementById("settingsFeedback");

  // Tab switching
  tabScanBtn.addEventListener("click", () => {
    tabScanBtn.classList.add("active");
    tabSettingsBtn.classList.remove("active");
    tabScan.classList.remove("hidden");
    tabSettings.classList.add("hidden");
  });

  tabSettingsBtn.addEventListener("click", () => {
    tabSettingsBtn.classList.add("active");
    tabScanBtn.classList.remove("active");
    tabSettings.classList.remove("hidden");
    tabScan.classList.add("hidden");
  });

  // Load stored settings
  const storage = await storageGet(["apiKey", "apiBaseUrl"]);
  const baseUrl = storage.apiBaseUrl || "http://localhost:5000";
  backendUrlInput.value = baseUrl;
  if (storage.apiKey) {
    apiKeyInput.value = storage.apiKey;
  }

  // Check backend health
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    if (res.ok) {
      connectionStatus.className = "status-indicator status-connected";
      connectionStatus.title = "Connected to NudgeShield Backend";
    }
  } catch (e) {
    connectionStatus.className = "status-indicator status-disconnected";
    connectionStatus.title = "Cannot reach NudgeShield Backend (check server)";
  }

  // Get active tab
  const [activeTab] = await queryActiveTab();
  if (activeTab && activeTab.url) {
    currentUrlDisplay.textContent = activeTab.url;
  } else {
    currentUrlDisplay.textContent = "No accessible webpage active";
    startScanBtn.disabled = true;
  }

  // Save Settings
  saveSettingsBtn.addEventListener("click", async () => {
    const newUrl = backendUrlInput.value.trim() || "http://localhost:5000";
    const newKey = apiKeyInput.value.trim();
    await storageSet({ apiBaseUrl: newUrl, apiKey: newKey });
    settingsFeedback.classList.remove("hidden");
    setTimeout(() => settingsFeedback.classList.add("hidden"), 2000);
  });

  // Start Scan
  startScanBtn.addEventListener("click", async () => {
    errorState.classList.add("hidden");
    resultsArea.classList.add("hidden");
    loadingState.classList.remove("hidden");

    try {
      // 1. Request content script extraction
      const contentResponse = await sendTabMessage(activeTab.id, {
        action: "EXTRACT_PAGE_CONTENT",
      });

      if (!contentResponse || !contentResponse.success) {
        throw new Error(
          "Could not inspect page. Ensure you are not on a protected browser page (chrome://, edge://, about:) and reload the tab."
        );
      }

      // 2. Send payload to background worker
      const bgResponse = await sendRuntimeMessage({
        action: "SEND_SCAN_TO_BACKEND",
        pageData: contentResponse.data,
      });

      if (!bgResponse || !bgResponse.success) {
        throw new Error(bgResponse?.error || "Scanning failed. Check API key and backend server.");
      }

      // 3. Render scan findings
      renderResults(bgResponse.data);
    } catch (err) {
      errorMessage.textContent = err.message;
      errorState.classList.remove("hidden");
    } finally {
      loadingState.classList.add("hidden");
    }
  });

  function renderResults(data) {
    resultsArea.classList.remove("hidden");

    const riskScore = data.risk_score || 0;
    const riskLevel = (data.risk_level || "safe").toLowerCase();
    const detections = data.detections || [];

    riskScoreDisplay.textContent = Math.round(riskScore);
    riskLevelBadge.textContent = riskLevel.toUpperCase();
    riskLevelBadge.className = `risk-badge badge-${riskLevel}`;

    detectionsCount.textContent = detections.length;

    if (data.risk_profile && data.risk_profile.summary) {
      riskSummaryText.textContent = data.risk_profile.summary;
    } else {
      riskSummaryText.textContent = `${detections.length} potential pattern(s) identified.`;
    }

    // Populate detections list with real-time warnings & exact location badges
    const warnings = data.real_time_warnings || (data.risk_profile && data.risk_profile.real_time_warnings) || [];
    let warningsHtml = "";
    if (warnings.length > 0) {
      warningsHtml = `
        <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 8px; margin-bottom: 10px;">
          <div style="font-weight: 700; color: #9f1239; font-size: 11px; display: flex; align-items: center; gap: 4px;">
            ⚠️ Real-Time Consumer Alerts (${warnings.length})
          </div>
          <div style="font-size: 10.5px; color: #be123c; margin-top: 3px;">
            ${escapeHtml(warnings[0].title)}
          </div>
          <div style="font-size: 10px; color: #047857; margin-top: 4px; font-weight: 600;">
            💡 ${escapeHtml(warnings[0].action)}
          </div>
        </div>
      `;
    }

    detectionsList.innerHTML = warningsHtml;
    if (detections.length === 0) {
      detectionsList.innerHTML += '<div style="color: #166534; font-size: 11px; padding: 6px;">No deceptive patterns identified on this view.</div>';
    } else {
      detections.forEach((d) => {
        const item = document.createElement("div");
        item.className = "detection-item";
        item.innerHTML = `
          <div class="item-top">
            <span class="item-cat">${escapeHtml(d.pattern_category)}</span>
            <span class="item-conf">${Math.round(d.confidence_score * 100)}% Conf.</span>
          </div>
          <div style="font-size: 10px; font-weight: 600; color: #4338ca; background: #eef2ff; border-radius: 4px; padding: 2px 6px; display: inline-block; margin-bottom: 4px;">
            📍 ${escapeHtml(d.page_location || 'Webpage Element')}
          </div>
          <div class="item-snippet">&ldquo;${escapeHtml(d.suspicious_text)}&rdquo;</div>
          <div class="item-exp">${escapeHtml(d.explanation)}</div>
          ${d.mitigation_advice ? `<div style="font-size: 10px; color: #065f46; margin-top: 4px; font-weight: 600;">🛡️ ${escapeHtml(d.mitigation_advice)}</div>` : ''}
        `;
        detectionsList.appendChild(item);
      });
    }


    // Web report deep link
    if (data.id) {
      viewFullReportLink.href = `http://localhost:5173/scans/${data.id}`;
      viewFullReportLink.classList.remove("hidden");
    }
  }

  function escapeHtml(text) {
    if (!text) return "";
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
});

