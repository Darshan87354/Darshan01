/**
 * NudgeShield Official JavaScript / Node.js SDK Client
 */

export class NudgeShieldClient {
  constructor(apiKey, baseUrl = "http://localhost:5000") {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  async _request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": this.apiKey,
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  info() {
    return this._request("/api/v1/developer/info", { method: "GET" });
  }

  analyzeUrl(url, persist = true) {
    return this._request("/api/v1/analyze/url", {
      method: "POST",
      body: JSON.stringify({ url, persist }),
    });
  }

  analyzeHtml(htmlContent, pageTitle = "JS SDK Audit", sourceUrl = "https://sdk.local", persist = false) {
    return this._request("/api/v1/analyze/html", {
      method: "POST",
      body: JSON.stringify({
        html_content: htmlContent,
        page_title: pageTitle,
        source_url: sourceUrl,
        persist,
      }),
    });
  }

  analyzeBatch(urls) {
    return this._request("/api/v1/analyze/batch", {
      method: "POST",
      body: JSON.stringify({ urls: urls.slice(0, 5) }),
    });
  }
}
