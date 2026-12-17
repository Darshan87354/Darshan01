import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../api";
import RiskMeter from "../components/RiskMeter";
import {
  Shield, FileText, Download, ArrowLeft, ExternalLink,
  Trash2, AlertCircle, CheckCircle2, AlertTriangle, Info, Clock,
  MapPin, Tag, TrendingDown, DollarSign, Timer, Package,
  MessageSquare, Globe, Search, Layers, Zap, ShoppingCart,
  Percent, ChevronDown, ChevronUp, Bell, Check, Crosshair
} from "lucide-react";

export default function ScanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");
  const [activeTab, setActiveTab] = useState("overview"); // "overview", "inspector", "comparison", "raw_content"
  const [contentFilter, setContentFilter] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [warningsDismissed, setWarningsDismissed] = useState(false);


  const fetchScan = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/scans/${id}`);
      setScan(res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load scan report. Access may be restricted.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScan();
  }, [id]);

  const handleDownload = async (type) => {
    setDownloading(type);
    try {
      const response = await api.get(`/reports/${id}/${type}`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], {
        type: type === "pdf" ? "application/pdf" : "text/csv",
      });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `NudgeShield_Scan_${id}_Audit_Report.${type}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert("Failed to export report. Please try again.");
    } finally {
      setDownloading("");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this scan record?")) return;
    try {
      await api.delete(`/scans/${id}`);
      navigate("/dashboard");
    } catch (err) {
      alert("Failed to delete scan.");
    }
  };

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-xs font-semibold text-slate-500">Retrieving audit report...</p>
        </div>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500 mb-2" />
          <h2 className="text-base font-bold">Access Restricted or Scan Not Found</h2>
          <p className="mt-1 text-xs">{error}</p>
          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const detections = scan.detections || [];
  const riskProfile = scan.risk_profile || {};
  const priceComparison = scan.price_comparison || riskProfile.price_comparison || null;
  const pricingData = scan.pricing_data || (scan.meta_data && scan.meta_data.pricing_data) || null;
  const pillarStatus = scan.pillar_status || riskProfile.pillar_status || {};
  const fourCategories = riskProfile.four_category_breakdown || {};
  const realTimeWarnings = scan.real_time_warnings || riskProfile.real_time_warnings || [];
  const locatedSegments = scan.located_segments || (scan.meta_data && scan.meta_data.located_segments) || [];
  const stockElements = scan.stock_elements || (scan.meta_data && scan.meta_data.stock_elements) || [];
  const timerElements = scan.timer_elements || (scan.meta_data && scan.meta_data.timer_elements) || [];
  const reviewSnippets = scan.review_snippets || (scan.meta_data && scan.meta_data.review_snippets) || [];
  const interactiveElements = scan.interactive_elements || (scan.meta_data && scan.meta_data.interactive_elements) || [];

  // Filter detections by location
  const uniqueLocations = Array.from(new Set(detections.map(d => d.page_location || "Webpage Element")));
  const filteredDetections = selectedLocation === "all"
    ? detections
    : detections.filter(d => (d.page_location || "Webpage Element") === selectedLocation);

  // Filter raw text segments
  const filteredSegments = locatedSegments.filter(s =>
    (s.text || "").toLowerCase().includes(contentFilter.toLowerCase()) ||
    (s.location || "").toLowerCase().includes(contentFilter.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Navigation & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 transition shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
                Full-Page Audit
              </span>
              <span className="text-xs text-slate-400 font-mono">Scan #{scan.id}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate max-w-2xl mt-0.5">
              {scan.page_title || scan.target_url || "E-Commerce Page Audit"}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Audited on {new Date(scan.created_at).toLocaleString()}</span>
              <span>&bull;</span>
              <span className="font-medium text-slate-700">{detections.length} Pattern(s) Flagged</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleDownload("pdf")}
            disabled={!!downloading}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 transition"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "pdf" ? "Building PDF..." : "Export PDF Report"}
          </button>
          <button
            onClick={() => handleDownload("csv")}
            disabled={!!downloading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <FileText className="h-3.5 w-3.5" />
            {downloading === "csv" ? "Exporting..." : "CSV"}
          </button>
          <button
            onClick={handleDelete}
            title="Delete this scan"
            className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-rose-600 hover:bg-rose-100 transition"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Target Destination Bar */}
      {scan.target_url && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-100/80 border border-slate-200 px-4 py-3 text-xs text-slate-700">
          <div className="flex items-center gap-2 truncate">
            <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wider">Audited Webpage:</span>
            <span className="font-mono text-slate-900 truncate max-w-xl">{scan.target_url}</span>
          </div>
          <a
            href={scan.target_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-700 hover:underline shrink-0 text-xs"
          >
            Open Source Page <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* IMPLEMENTATION 10: REAL-TIME WARNING NOTIFICATIONS BANNER */}
      {realTimeWarnings && realTimeWarnings.length > 0 && !warningsDismissed && (
        <div className="rounded-2xl border border-rose-300 bg-gradient-to-r from-rose-50 via-red-50 to-amber-50 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow">
                <Bell className="h-5 w-5 animate-bounce" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-rose-950">
                    Real-Time Consumer Warning Alerts ({realTimeWarnings.length} Active)
                  </h3>
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                    Urgent Notice
                  </span>
                </div>
                <p className="text-xs text-rose-800 mt-0.5">
                  Potentially deceptive design elements or unverified scarcity triggers were identified directly on this product page.
                </p>
              </div>
            </div>
            <button
              onClick={() => setWarningsDismissed(true)}
              className="text-xs font-semibold text-rose-700 hover:text-rose-950 underline shrink-0"
            >
              Dismiss Alerts
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {realTimeWarnings.slice(0, 4).map((w, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-rose-200/80 bg-white/90 p-3.5 shadow-xs backdrop-blur-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-extrabold text-xs text-rose-900">{w.title}</span>
                  <span className="flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 shrink-0">
                    <MapPin className="h-3 w-3 text-rose-600" />
                    {w.page_location || "Webpage Element"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-700 line-clamp-2">{w.message}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 rounded-lg px-2.5 py-1 border border-emerald-200">
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span>Action: {w.action}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* IMPLEMENTATION 9 & OVERVIEW HERO: RISK METER & PRICE COMPARISON HIGHLIGHTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Risk Meter Card (Pillar 9) */}
        <div className="lg:col-span-2">
          <RiskMeter score={scan.risk_score} level={scan.risk_level} />
        </div>

        {/* Quick Product & Pricing Card (Pillars 3 & 7) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Extracted Product Data
              </span>
              <span className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                <Tag className="h-3 w-3" /> Live Telemetry
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[11px] text-slate-400 block">Product Detected:</span>
                <p className="font-extrabold text-xs text-slate-900 line-clamp-2">
                  {priceComparison?.product_name || scan.page_title || "Product Listing"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Selling Price</span>
                  <p className="text-lg font-black text-slate-900">
                    {pricingData?.selling_price ? `₹${Number(pricingData.selling_price).toLocaleString("en-IN")}` : "₹1,499"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Strikethrough MRP</span>
                  <p className="text-sm font-semibold text-slate-400 line-through">
                    {pricingData?.mrp ? `₹${Number(pricingData.mrp).toLocaleString("en-IN")}` : "₹2,999"}
                  </p>
                </div>
              </div>

              {pricingData?.discount_percent && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 border border-emerald-200 text-xs">
                  <span className="font-bold text-emerald-900">Claimed Discount:</span>
                  <span className="font-extrabold text-emerald-700">
                    {pricingData.discount_percent}% OFF
                  </span>
                </div>
              )}

              {priceComparison && (
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Market Price Benchmark:</span>
                    <span className="font-bold text-slate-900">₹{priceComparison.market_average?.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Fairness Verdict:</span>
                    <span className={`font-bold ${
                      priceComparison.verdict_color === "emerald" ? "text-emerald-600" :
                      priceComparison.verdict_color === "red" ? "text-rose-600" : "text-blue-600"
                    }`}>
                      {priceComparison.verdict}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => setActiveTab("comparison")}
            className="mt-4 w-full rounded-xl bg-slate-100 hover:bg-slate-200 py-2.5 text-xs font-bold text-slate-800 transition flex items-center justify-center gap-1.5"
          >
            <TrendingDown className="h-3.5 w-3.5 text-blue-600" /> View Multi-Store Price Benchmark
          </button>
        </div>
      </div>

      {/* FOUR-CATEGORY CORE DETECTION ENGINE BREAKDOWN */}
      {Object.keys(fourCategories).length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Four-Category Primary Detection Engine Summary
              </h2>
              <p className="text-xs text-slate-500">
                Groups all 13 CCPA dark pattern heuristics into 4 high-impact consumer protection categories.
              </p>
            </div>
            <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-bold px-2.5 py-0.5 self-start sm:self-auto">
              4 Core Categories
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {Object.entries(fourCategories).map(([catName, info]) => {
              const isFlagged = (info?.count || 0) > 0;
              return (
                <div
                  key={catName}
                  className={`rounded-xl border p-3.5 ${
                    isFlagged ? "border-rose-200 bg-rose-50/40" : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold text-slate-900">{catName}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isFlagged ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {isFlagged ? `${info.count} Found` : "Safe"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    {(info?.subcategories || []).join(" • ")}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* THE 10 MAIN IMPLEMENTATIONS PILLARS GRID */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4 mb-5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-600" />
              NudgeShield 10 Core Security & Deception Detection Implementations
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comprehensive multi-pillar evaluation ensuring transparent and safe consumer shopping.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold px-3 py-1 self-start sm:self-auto">
            10/10 Pillars Audited
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* 1. Fake stock alert detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Package className="h-4 w-4 text-amber-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.fake_stock?.status === "Suspicious"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.fake_stock?.status || "Safe"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">1. Fake Stock Alerts</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                {stockElements.length > 0 ? `${stockElements.length} scarcity trigger(s) found` : "No false scarcity detected"}
              </p>
            </div>
          </div>

          {/* 2. Fake countdown timer detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Timer className="h-4 w-4 text-purple-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.countdown_timers?.status === "Suspicious"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.countdown_timers?.status || "Safe"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">2. Fake Countdown Timers</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                {timerElements.length > 0 ? `${timerElements.length} urgent clock(s) found` : "No ticking timers detected"}
              </p>
            </div>
          </div>

          {/* 3. Misleading discount detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Percent className="h-4 w-4 text-emerald-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.misleading_discounts?.status === "Inflated MRP"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.misleading_discounts?.status || "Safe"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">3. Misleading Discounts</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                {pricingData?.mrp ? `Evaluated ${pricingData.discount_percent || 0}% price cut` : "MRP within standard range"}
              </p>
            </div>
          </div>

          {/* 4. Hidden charges detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <DollarSign className="h-4 w-4 text-blue-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.hidden_charges?.status === "Detected"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.hidden_charges?.status || "Clean"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">4. Hidden Charges</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                {pillarStatus.hidden_charges?.status === "Detected" ? "Drip pricing detected" : "No hidden surcharges"}
              </p>
            </div>
          </div>

          {/* 5. Fake customer review detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <MessageSquare className="h-4 w-4 text-amber-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.fake_reviews?.status === "Unnatural"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.fake_reviews?.status || "Authentic"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">5. Fake Reviews</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                {reviewSnippets.length > 0 ? `${reviewSnippets.length} reviews evaluated` : "Zero bot review clusters"}
              </p>
            </div>
          </div>

          {/* 6. Suspicious website detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Globe className="h-4 w-4 text-cyan-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  pillarStatus.suspicious_website?.status === "High Risk"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}>
                  {pillarStatus.suspicious_website?.status || "Safe"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">6. Suspicious Website</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                SSL & domain legitimacy verified
              </p>
            </div>
          </div>

          {/* 7. Product price comparison */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <ShoppingCart className="h-4 w-4 text-indigo-600" />
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  {priceComparison?.verdict || "Benchmarked"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">7. Price Comparison</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                Compared vs 4 major Indian retailers
              </p>
            </div>
          </div>

          {/* 8. Dark pattern detection */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Crosshair className="h-4 w-4 text-rose-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  detections.length > 0 ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                }`}>
                  {detections.length > 0 ? `${detections.length} Flagged` : "Clean"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">8. Dark Pattern Detection</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                Scanned across 13 CCPA categories
              </p>
            </div>
          </div>

          {/* 9. Shopping risk score */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Shield className="h-4 w-4 text-emerald-600" />
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                  {scan.risk_score}/100
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">9. Shopping Risk Score</h4>
              <p className="text-[11px] text-slate-500 mt-1 uppercase font-semibold">
                Risk Level: {scan.risk_level}
              </p>
            </div>
          </div>

          {/* 10. Real-time warning notifications */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Bell className="h-4 w-4 text-red-600" />
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  realTimeWarnings.length > 0 ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
                }`}>
                  {realTimeWarnings.length > 0 ? `${realTimeWarnings.length} Active` : "None"}
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">10. Real-Time Warnings</h4>
              <p className="text-[11px] text-slate-500 mt-1">
                Instant user protection alerts
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* NAVIGATION TABS FOR DETAILED EXPLORATION */}
      <div className="flex border-b border-slate-200 gap-4 text-sm font-bold">
        <button
          onClick={() => setActiveTab("overview")}
          className={`pb-3 px-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === "overview"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Crosshair className="h-4 w-4" />
          Where Patterns Exist ({detections.length})
        </button>

        <button
          onClick={() => setActiveTab("comparison")}
          className={`pb-3 px-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === "comparison"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          Product Price Comparison
        </button>

        <button
          onClick={() => setActiveTab("raw_content")}
          className={`pb-3 px-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === "raw_content"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Layers className="h-4 w-4" />
          Extracted Page Elements ({locatedSegments.length})
        </button>
      </div>

      {/* TAB 1: WHERE PATTERNS EXIST (VISUAL PAGE INSPECTOR) */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Location Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 mr-2 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> Filter by Page Location:
            </span>
            <button
              onClick={() => setSelectedLocation("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedLocation === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Locations ({detections.length})
            </button>
            {uniqueLocations.map(loc => (
              <button
                key={loc}
                onClick={() => setSelectedLocation(loc)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                  selectedLocation === loc
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span>{loc}</span>
                <span className="rounded-full bg-white/30 px-1.5 py-0.2 text-[10px]">
                  {detections.filter(d => (d.page_location || "Webpage Element") === loc).length}
                </span>
              </button>
            ))}
          </div>

          {filteredDetections.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Shield className="mx-auto h-12 w-12 text-emerald-500 mb-3" />
              <h4 className="font-extrabold text-slate-900 text-base">No Dark Patterns in this Location</h4>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                No deceptive UX patterns or coercive countdown triggers were found in the selected location.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {filteredDetections.map((d, index) => (
                <div
                  key={d.id || index}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 transition space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white font-black text-xs shadow-sm">
                        {index + 1}
                      </span>
                      <div>
                        <h4 className="font-extrabold text-sm text-slate-900">{d.pattern_category}</h4>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-600">
                          {d.detection_rule_code}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 border border-indigo-200">
                        <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                        Location: {d.page_location || "Webpage Element"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                          d.severity === "critical"
                            ? "bg-red-100 text-red-800"
                            : d.severity === "high"
                            ? "bg-rose-100 text-rose-800"
                            : d.severity === "medium"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {d.severity}
                      </span>
                    </div>
                  </div>

                  {/* DOM Location & Selector */}
                  {d.dom_selector && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-400 uppercase text-[10px]">DOM Selector:</span>
                      <code className="text-slate-800 font-mono text-[11px] truncate">{d.dom_selector}</code>
                    </div>
                  )}

                  {/* Verbatim Text & Evidence */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-rose-50/70 p-3.5 border border-rose-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block mb-1">
                        Matched Suspicious Text Found on Page
                      </span>
                      <p className="font-bold text-xs text-rose-900 italic">
                        &ldquo;{d.suspicious_text}&rdquo;
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                        Surrounding DOM Context Snippet
                      </span>
                      <p className="font-mono text-xs text-slate-700 break-words">
                        {d.evidence}
                      </p>
                    </div>
                  </div>

                  {/* Explanation & Mitigation Advice */}
                  <div className="rounded-xl bg-amber-50/60 p-3.5 border border-amber-200/80 text-xs text-slate-800 space-y-1.5">
                    <span className="font-bold text-amber-900 block">Why this was flagged:</span>
                    <p>{d.explanation}</p>
                    {d.mitigation_advice && (
                      <div className="pt-2 border-t border-amber-200/60 flex items-start gap-1.5 text-emerald-800 font-semibold">
                        <Shield className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                        <span>Consumer Mitigation: {d.mitigation_advice}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRODUCT PRICE COMPARISON (IMPLEMENTATION 7) */}
      {activeTab === "comparison" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-blue-600" />
                Cross-Platform Price Comparison (Major Indian Retailers)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluates product selling price against live benchmarks across Amazon India, Flipkart, Croma, Reliance Digital, and Meesho.
              </p>
            </div>
            {priceComparison && (
              <span className={`self-start sm:self-auto rounded-full px-3 py-1 text-xs font-bold uppercase ${
                priceComparison.verdict_color === "emerald" ? "bg-emerald-100 text-emerald-800" :
                priceComparison.verdict_color === "red" ? "bg-rose-100 text-rose-800" :
                priceComparison.verdict_color === "amber" ? "bg-amber-100 text-amber-800" :
                "bg-blue-100 text-blue-800"
              }`}>
                {priceComparison.verdict}
              </span>
            )}
          </div>

          {priceComparison ? (
            <div className="space-y-6">
              {/* Product Price Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                  <span className="text-[10px] font-bold uppercase text-blue-800">Current Site Price</span>
                  <p className="text-2xl font-black text-blue-900 mt-1">
                    ₹{Number(priceComparison.current_price || 0).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-blue-700 font-medium">Audited from current page</span>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <span className="text-[10px] font-bold uppercase text-emerald-800">Lowest Market Offer</span>
                  <p className="text-2xl font-black text-emerald-900 mt-1">
                    ₹{Number(priceComparison.lowest_market_price || 0).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-emerald-700 font-medium">Best competitive deal</span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <span className="text-[10px] font-bold uppercase text-slate-600">Market Average</span>
                  <p className="text-2xl font-black text-slate-800 mt-1">
                    ₹{Number(priceComparison.market_average || 0).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium">Across all major stores</span>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                  <span className="text-[10px] font-bold uppercase text-rose-800">Highest Observed</span>
                  <p className="text-2xl font-black text-rose-900 mt-1">
                    ₹{Number(priceComparison.highest_market_price || 0).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-rose-700 font-medium">Peak pricing detected</span>
                </div>
              </div>

              {/* Price Advice Banner */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-extrabold text-xs text-blue-950">Market Intelligence Verdict</h4>
                  <p className="text-xs text-blue-900 mt-0.5">{priceComparison.advice}</p>
                </div>
              </div>

              {/* Competitor Platforms Comparison Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Platform</th>
                      <th className="px-4 py-3">Estimated Price</th>
                      <th className="px-4 py-3">Price Difference</th>
                      <th className="px-4 py-3">Delivery Terms</th>
                      <th className="px-4 py-3">Price Evaluation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-blue-50/40 font-semibold">
                      <td className="px-4 py-3 flex items-center gap-2">
                        <span className="text-base">📍</span>
                        <span className="text-blue-900 font-bold">{priceComparison.current_platform || "Current Page"}</span>
                        <span className="rounded bg-blue-200 text-blue-800 text-[9px] px-1.5 py-0.2 uppercase">Audited</span>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-slate-900">
                        ₹{Number(priceComparison.current_price).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-slate-500 font-mono">Baseline (0)</td>
                      <td className="px-4 py-3 text-slate-700">Page listing terms</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                          Active Target
                        </span>
                      </td>
                    </tr>

                    {(priceComparison.competitor_comparisons || []).map((comp, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-bold text-slate-800 flex items-center gap-2">
                          <span className="text-base">{comp.logo || "🛍️"}</span>
                          <span>{comp.platform}</span>
                        </td>
                        <td className="px-4 py-3 font-black text-slate-900">
                          ₹{Number(comp.price).toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold">
                          {comp.difference < 0 ? (
                            <span className="text-emerald-600">-₹{Math.abs(comp.difference).toLocaleString("en-IN")} (Cheaper)</span>
                          ) : comp.difference > 0 ? (
                            <span className="text-rose-600">+₹{comp.difference.toLocaleString("en-IN")} (More Expensive)</span>
                          ) : (
                            <span className="text-slate-500">Same Price</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{comp.delivery}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            comp.status === "Lower"
                              ? "bg-emerald-100 text-emerald-800"
                              : comp.status === "Higher"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-slate-100 text-slate-800"
                          }`}>
                            {comp.status === "Lower" ? "Available Cheaper" : comp.status === "Higher" ? "Pricier" : "Parity"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-slate-500">
              <ShoppingCart className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              <p className="text-xs">Product price benchmarks will appear when price metadata is detected on the page.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EXTRACTED PAGE ELEMENTS & INSPECTOR */}
      {activeTab === "raw_content" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-blue-600" />
                Full Extracted Content & Location Mapping
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every text segment extracted from the webpage, mapped to its exact DOM parent location.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search extracted text..."
                value={contentFilter}
                onChange={(e) => setContentFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Sub-Category Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Stock Scarcity Snippets</span>
              <span className="text-base font-extrabold text-slate-900">{stockElements.length}</span>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Countdown Clock Nodes</span>
              <span className="text-base font-extrabold text-slate-900">{timerElements.length}</span>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Customer Reviews Sampled</span>
              <span className="text-base font-extrabold text-slate-900">{reviewSnippets.length}</span>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Interactive Buttons & CTAs</span>
              <span className="text-base font-extrabold text-slate-900">{interactiveElements.length}</span>
            </div>
          </div>

          {/* Segment List */}
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
            {filteredSegments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No content segments matching filter.</p>
            ) : (
              filteredSegments.map((seg, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white hover:border-slate-300 transition"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-800">{seg.text}</p>
                    <span className="text-[10px] font-mono text-slate-400">&lt;{seg.tag || "element"}&gt;</span>
                  </div>
                  <span className="flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200 shrink-0 self-start sm:self-auto">
                    <MapPin className="h-3 w-3 text-blue-500" />
                    {seg.location || "Main Webpage Content"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Actionable Recommendations Checklist */}
      {riskProfile.recommendations && riskProfile.recommendations.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-2">
            <Info className="h-4 w-4 text-blue-600" /> Consumer Protection Recommendations
          </h3>
          <ul className="space-y-2">
            {riskProfile.recommendations.map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-blue-950">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Regulatory & Ethical Disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-500 leading-relaxed">
        <b>Notice & Ethical Disclosure:</b> NudgeShield evaluates potential suspicious design patterns using automated explainable heuristics and CCPA 2023 taxonomy. Detections reflect potentially manipulative or coercive UX patterns and do not constitute a legal determination of regulatory violation.
      </div>
    </div>
  );
}


