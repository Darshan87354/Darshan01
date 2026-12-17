import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import {
  Code2, Key, Webhook, Play, Copy, Check, Trash2,
  ShieldCheck, Terminal, FileJson, Plus, AlertCircle
} from "lucide-react";

export default function DeveloperPortalPage() {
  const [devInfo, setDevInfo] = useState(null);
  const [webhooks, setWebhooks] = useState([]);
  const [openapiSpec, setOpenapiSpec] = useState(null);
  const [loading, setLoading] = useState(true);

  // API Playground
  const [playgroundHtml, setPlaygroundHtml] = useState(
    `<div class="offer">Hurry! Only 1 left in stock! Deal ends in 03:00 minutes. Convenience fee ₹199 added at payment.</div>`
  );
  const [playgroundResult, setPlaygroundResult] = useState(null);
  const [runningPlayground, setRunningPlayground] = useState(false);

  // New Webhook Form
  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("");
  const [whError, setWhError] = useState("");
  const [createdSecret, setCreatedSecret] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  const loadDeveloperData = async () => {
    try {
      setLoading(true);
      const [infoRes, whRes, specRes] = await Promise.all([
        api.get("/v1/developer/info"),
        api.get("/v1/webhooks"),
        api.get("/v1/openapi.json"),
      ]);
      setDevInfo(infoRes.data);
      setWebhooks(whRes.data.webhooks || []);
      setOpenapiSpec(specRes.data);
    } catch (err) {
      console.error("Failed loading developer portal", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeveloperData();
  }, []);

  const handleRunPlayground = async (e) => {
    e.preventDefault();
    setRunningPlayground(true);
    setPlaygroundResult(null);
    try {
      const res = await api.post("/v1/analyze/html", {
        html_content: playgroundHtml,
        page_title: "Developer Playground Test",
        persist: false,
      });
      setPlaygroundResult(res.data);
    } catch (err) {
      setPlaygroundResult({ error: err.response?.data?.error || "Request failed" });
    } finally {
      setRunningPlayground(false);
    }
  };

  const handleCreateWebhook = async (e) => {
    e.preventDefault();
    setWhError("");
    setCreatedSecret("");
    try {
      const res = await api.post("/v1/webhooks", {
        name: whName,
        target_url: whUrl,
        events: ["scan.completed", "risk.high"],
      });
      setCreatedSecret(res.data.webhook?.secret_token || "");
      setWhName("");
      setWhUrl("");
      loadDeveloperData();
    } catch (err) {
      setWhError(err.response?.data?.reason || err.response?.data?.error || "Failed to register webhook.");
    }
  };

  const handleDeleteWebhook = async (id) => {
    try {
      await api.delete(`/v1/webhooks/${id}`);
      loadDeveloperData();
    } catch (err) {
      alert("Failed to remove webhook.");
    }
  };

  const copySnippet = (label, text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(label);
    setTimeout(() => setCopiedCode(""), 2000);
  };

  const curlSample = `curl -X POST http://localhost:5000/api/v1/analyze/url \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${devInfo?.api_key_preview || 'YOUR_API_KEY'}" \\
  -d '{"url": "https://example-store.in/product"}'`;

  const pythonSample = `from sdk.python.nudgeshield_client import NudgeShieldClient

client = NudgeShieldClient(api_key="YOUR_API_KEY", base_url="http://localhost:5000")
report = client.analyze_url("https://example-store.in/product")
print(report["risk_score"], report["four_category_breakdown"])`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
              Phase 8 Integrations
            </span>
            <span className="text-xs text-slate-400">API v1.0.0 &bull; OpenAPI 3.0</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 flex items-center gap-2.5">
            <Code2 className="h-7 w-7 text-indigo-600" />
            Developer API &amp; External Integrations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Programmatic REST endpoints, Python &amp; Node.js SDKs, and HMAC-SHA256 signed webhook notifications.
          </p>
        </div>

        <Link
          to="/profile"
          className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition self-start sm:self-auto"
        >
          <Key className="h-4 w-4" /> Manage Full API Key
        </Link>
      </div>

      {/* API Status Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">API Key Status</span>
          <p className="text-sm font-mono font-bold text-slate-900 mt-1">
            {loading ? "Loading..." : devInfo?.api_key_preview || "Configure in Profile"}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold block mt-1">
            Accepted via X-API-Key header
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">Rate Limit &amp; Protection</span>
          <p className="text-sm font-black text-slate-900 mt-1">{devInfo?.rate_limit || "120 req/min"}</p>
          <span className="text-[11px] text-slate-500 block mt-1">SSRF Shield &amp; Input Sanitization Active</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase text-slate-400">Active Webhooks</span>
          <p className="text-sm font-black text-indigo-600 mt-1">{webhooks.length} Subscription(s)</p>
          <span className="text-[11px] text-slate-500 block mt-1">Signed with HMAC-SHA256</span>
        </div>
      </div>

      {/* SDK & cURL Code Examples */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold flex items-center gap-2 text-blue-300">
              <Terminal className="h-4 w-4" /> cURL Integration
            </span>
            <button
              onClick={() => copySnippet("curl", curlSample)}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
            >
              {copiedCode === "curl" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copiedCode === "curl" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto text-slate-200 leading-relaxed">{curlSample}</pre>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold flex items-center gap-2 text-emerald-300">
              <Code2 className="h-4 w-4" /> Python SDK (`sdk/python/nudgeshield_client.py`)
            </span>
            <button
              onClick={() => copySnippet("python", pythonSample)}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
            >
              {copiedCode === "python" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copiedCode === "python" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto text-slate-200 leading-relaxed">{pythonSample}</pre>
        </div>
      </div>

      {/* Live API Playground & Webhook Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive API Playground */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Play className="h-4 w-4 text-blue-600" /> Live API v1 Playground (`POST /api/v1/analyze/html`)
              </h3>
              <p className="text-xs text-slate-400">Execute a live API v1 request and inspect the JSON response.</p>
            </div>
          </div>

          <form onSubmit={handleRunPlayground} className="space-y-3">
            <textarea
              rows={4}
              value={playgroundHtml}
              onChange={(e) => setPlaygroundHtml(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={runningPlayground}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {runningPlayground ? "Running API Request..." : "Execute API Call"}
            </button>
          </form>

          {playgroundResult && (
            <pre className="max-h-64 overflow-auto rounded-xl bg-slate-950 p-3.5 text-[11px] font-mono text-emerald-300">
              {JSON.stringify(playgroundResult, null, 2)}
            </pre>
          )}
        </div>

        {/* Webhook Manager (HMAC-SHA256 + SSRF Protected) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Webhook className="h-4 w-4 text-indigo-600" /> Signed Webhook Subscriptions (HMAC-SHA256)
            </h3>
            <p className="text-xs text-slate-400">
              Receive signed `X-NudgeShield-Signature` event callbacks. Targets are verified by SSRF Shield.
            </p>
          </div>

          {whError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{whError}</span>
            </div>
          )}

          {createdSecret && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <span className="font-bold block">Webhook Registered! Signing Secret:</span>
              <code className="font-mono font-bold break-all">{createdSecret}</code>
            </div>
          )}

          <form onSubmit={handleCreateWebhook} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              required
              placeholder="Name (e.g. SIEM Hook)"
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="url"
              required
              placeholder="https://webhook.example.com/hook"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {webhooks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No webhooks configured yet.</p>
            ) : (
              webhooks.map((wh) => (
                <div key={wh.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{wh.name}</span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                        HMAC-SHA256
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate">{wh.target_url}</p>
                    <p className="text-[10px] text-slate-400">Secret: {wh.secret_preview}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteWebhook(wh.id)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-100"
                    title="Delete webhook"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* OpenAPI 3.0 Spec Preview */}
      {openapiSpec && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <FileJson className="h-4 w-4 text-blue-600" /> OpenAPI 3.0 Specification (`/api/v1/openapi.json`)
            </h3>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> Validated Schema
            </span>
          </div>
          <pre className="max-h-56 overflow-auto rounded-xl bg-slate-50 border border-slate-200 p-4 text-[11px] font-mono text-slate-700">
            {JSON.stringify(openapiSpec, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
