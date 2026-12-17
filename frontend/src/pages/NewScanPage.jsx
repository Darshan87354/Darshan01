import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../api";
import {
  Search, Code, Globe, Shield, AlertTriangle, ArrowRight,
  Sparkles, CheckCircle2, AlertCircle, HelpCircle
} from "lucide-react";

const SAMPLES = {
  ecommerce: {
    title: "Trending Electronics Store - Product Buy Box",
    url: "https://shop.indiadeals.demo/products/wireless-headphones",
    html: `
<div class="product-page">
  <h1 class="product-title">Noise Cancelling Wireless Bluetooth Headphones</h1>
  <div class="price-box">
    <span class="original-price"><del>₹4,999</del></span>
    <span class="selling-price">₹1,499</span>
    <span class="discount-badge">70% OFF</span>
  </div>
  <div class="deal-countdown">
    ⚡ Lightning Deal ends in 04:59 minutes! Price valid for next 5 mins.
  </div>
  <div class="scarcity-alert">
    Hurry, only 2 left in stock! 87 people viewing this right now.
  </div>
  <div class="checkout-surcharges">
    <p>Mandatory convenience fee: ₹99 added at checkout.</p>
    <p>Device protection insurance: ₹149 pre-selected in your cart.</p>
  </div>
  <div class="customer-reviews">
    <p class="review">Super product! Best in the world! Must buy! Excellent item!</p>
    <p class="review">Super product! Best in the world! Must buy! Excellent item!</p>
  </div>
  <button class="btn-buy-now">Buy Now Before Deal Expires</button>
</div>
    `.trim(),
  },
  flight: {
    title: "MakeMyFlight Checkout Demo",
    url: "https://booking.makemyflight.demo/checkout",
    html: `
<div class="booking-portal">
  <h2>Flight Delhi (DEL) to Bengaluru (BLR)</h2>
  <div class="urgency-banner">
    Hurry, only 1 ticket left at this price! 98 people viewing this right now.
  </div>
  <div class="cart-breakdown">
    <p>Airfare: ₹4,800</p>
    <p>Travel insurance ₹199 pre-added to your ticket for safe flying.</p>
    <p>Convenience fees ₹350 added at payment step.</p>
  </div>
  <div class="modal">
    <p>Would you like to donate ₹20 to flood relief? (auto-checked)</p>
    <button class="decline-btn">No thanks, I hate saving money</button>
  </div>
</div>
    `.trim(),
  },
  subscription: {
    title: "SaaS Cloud Pro Checkout",
    url: "https://cloudstorage.demo/plans",
    html: `
<div class="pricing-table">
  <h3>Pro Cloud Storage</h3>
  <p class="price">₹299/mo* (billed annually as one payment of ₹3,588)</p>
  <p>Free for 7 days, then ₹3,588 renews automatically at regular price.</p>
  <p>Uncheck this box if you do not want us not to share your data with partners.</p>
  <button class="cta-primary">Claim Free Trial</button>
</div>
    `.trim(),
  },
  scareware: {
    title: "Download Portal Fake Alert",
    url: "https://freemedia.demo/files",
    html: `
<div class="alert-box">
  <h2>Warning! Urgent browser update required before proceeding to checkout.</h2>
  <p>Your computer might be missing critical codecs.</p>
  <button>Update Browser Now</button>
</div>
    `.trim(),
  },
};


export default function NewScanPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("url");
  const [url, setUrl] = useState(searchParams.get("url") || "");
  const [htmlContent, setHtmlContent] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUrlScan = async (e) => {
    e.preventDefault();
    if (!url) return;
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/scans", { target_url: url });
      navigate(`/scans/${res.data.id}`);
    } catch (err) {
      setError(
        err.response?.data?.reason ||
        err.response?.data?.details ||
        err.response?.data?.error ||
        "Scanning failed. Please check the URL and ensure the target is publicly accessible."
      );
      setLoading(false);
    }
  };

  const handleSnippetScan = async (e) => {
    e.preventDefault();
    if (!htmlContent) return;
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/scans/snippet", {
        html_content: htmlContent,
        page_title: pageTitle || "Direct HTML Snippet Scan",
        source_url: url || "https://client-snippet.local",
      });
      navigate(`/scans/${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.error || "Snippet analysis failed.");
      setLoading(false);
    }
  };

  const loadSample = (key) => {
    const s = SAMPLES[key];
    if (s) {
      setActiveTab("snippet");
      setHtmlContent(s.html);
      setPageTitle(s.title);
      setUrl(s.url);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-3 border border-blue-200">
          <Shield className="h-3.5 w-3.5" /> Explainable 13-Pattern Heuristic Engine
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Audit Webpage for Dark Patterns
        </h1>
        <p className="mt-2 text-xs text-slate-500">
          Scan any e-commerce or booking website URL safely, or test raw DOM snippets directly with immediate feedback.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6">
        <button
          onClick={() => setActiveTab("url")}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs font-bold transition ${
            activeTab === "url"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Globe className="h-4 w-4" /> Live Webpage URL Scanner
        </button>
        <button
          onClick={() => setActiveTab("snippet")}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs font-bold transition ${
            activeTab === "snippet"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Code className="h-4 w-4" /> Direct HTML / Text Snippet
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-xs font-medium text-red-700 border border-red-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Scan Blocked or Failed:</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {activeTab === "url" ? (
          <form onSubmit={handleUrlScan} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Target Website URL
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Globe className="h-4 w-4" />
                </div>
                <input
                  type="url"
                  required
                  placeholder="https://www.example.com/flights/del-blr"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="block w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                SSRF Guard enforces DNS resolution, blocks loopback/private subnets, and re-validates redirects.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500 disabled:opacity-50 transition"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Resolving DNS & Extracting DOM...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" /> Start Safe URL Scan
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSnippetScan} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Page Title / Context (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Flight Checkout Page"
                value={pageTitle}
                onChange={(e) => setPageTitle(e.target.value)}
                className="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                HTML Markup or Text Corpus
              </label>
              <textarea
                required
                rows={8}
                placeholder="Paste HTML elements, button tags, or checkout page text to analyze..."
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
                className="block w-full rounded-xl border border-slate-300 p-3.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500 disabled:opacity-50 transition"
            >
              {loading ? "Analyzing Snippet..." : "Evaluate Dark Patterns"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>

      {/* Preset Test Vectors */}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Pre-loaded Indian E-Commerce Test Vectors
          </h3>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Click any sample below to pre-populate and test the 13 dark pattern detection categories immediately:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => loadSample("ecommerce")}
            className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-left hover:border-blue-400 hover:shadow-sm transition"
          >
            <div className="font-bold text-xs text-blue-900">10-Pillars E-Commerce</div>
            <div className="text-[10px] text-blue-700 mt-1">Stock scarcity, deal clock, ₹1499 pricing, fees</div>
          </button>
          <button
            type="button"
            onClick={() => loadSample("flight")}
            className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-300 hover:shadow-sm transition"
          >
            <div className="font-bold text-xs text-slate-900">Flight Booking Portal</div>
            <div className="text-[10px] text-slate-500 mt-1">Urgency, Basket Sneaking, Drip Pricing</div>
          </button>
          <button
            type="button"
            onClick={() => loadSample("subscription")}
            className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-300 hover:shadow-sm transition"
          >
            <div className="font-bold text-xs text-slate-900">Subscription Trap</div>
            <div className="text-[10px] text-slate-500 mt-1">Hidden recurring charge & trick questions</div>
          </button>
          <button
            type="button"
            onClick={() => loadSample("scareware")}
            className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-300 hover:shadow-sm transition"
          >
            <div className="font-bold text-xs text-slate-900">Scareware & Fake Alert</div>
            <div className="text-[10px] text-slate-500 mt-1">Urgent fake browser update prompt</div>
          </button>
        </div>

      </div>
    </div>
  );
}

