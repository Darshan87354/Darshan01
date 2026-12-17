import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Shield, AlertTriangle, Eye, Lock, ArrowRight, CheckCircle2,
  Cpu, FileText, Chrome, Sparkles
} from "lucide-react";

const CATEGORIES = [
  { name: "False Urgency", desc: "Artificial countdown timers, 'Only 1 ticket left', simulated demand counters." },
  { name: "Basket Sneaking", desc: "Auto-added travel insurance, charity donations, or optional protection plans." },
  { name: "Confirm Shaming", desc: "Manipulative guilt-tripping text on opt-out buttons ('No thanks, I hate saving')." },
  { name: "Forced Action", desc: "Compulsory mobile app download or mandatory notification opt-in to checkout." },
  { name: "Subscription Trap", desc: "Free trials rolling into recurring charges without transparent cancel procedures." },
  { name: "Interface Interference", desc: "Deceptive button contrast or pre-selected expensive upgrade tiers." },
  { name: "Bait and Switch", desc: "Advertised low fares disappearing unexpectedly upon final booking screen." },
  { name: "Drip Pricing", desc: "Undisclosed platform, airport, or convenience fees revealed only at payment." },
  { name: "Disguised Advertisement", desc: "Sponsored recommendations styled to mimic organic search results." },
  { name: "Nagging", desc: "Persistent repeated popups without a permanent 'Do not ask again' option." },
  { name: "Trick Questions", desc: "Confusing double negatives designed to mislead opt-out marketing consent." },
  { name: "SaaS Billing", desc: "Deceptive monthly rates hiding full annual upfront commitments." },
  { name: "Rogue Malware / Fake Alerts", desc: "Deceptive browser update banners prompting malicious downloads." },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [quickUrl, setQuickUrl] = useState("");

  const handleQuickScan = (e) => {
    e.preventDefault();
    if (!quickUrl) return;
    if (isAuthenticated) {
      navigate(`/new-scan?url=${encodeURIComponent(quickUrl)}`);
    } else {
      navigate(`/login?redirect=${encodeURIComponent(`/new-scan?url=${quickUrl}`)}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-24 lg:pt-24 lg:pb-32">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/70 to-transparent pointer-events-none" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-slate-900 max-w-4xl mx-auto leading-tight">
            Detect and Expose <span className="text-blue-600">Dark Patterns</span> on Shopping & Booking Websites
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed">
            NudgeShield is an intelligent, explainable security and consumer-protection platform engineered to detect deceptive UX designs, false scarcity, drip fees, and coercive checkouts across Indian digital commerce.
          </p>

          {/* Quick Scanner Bar */}
          <form onSubmit={handleQuickScan} className="mt-10 max-w-2xl mx-auto flex flex-col sm:flex-row gap-3 p-2 bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200">
            <input
              type="url"
              required
              placeholder="Paste e-commerce or booking URL (e.g., https://example.com/flight)..."
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              className="flex-1 px-4 py-3 text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/25 hover:bg-blue-500 transition"
            >
              Analyze Page <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-6 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> SSRF Protected</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> 13 Pattern Categories</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Manifest V3 Extension</span>
          </div>
        </div>
      </section>

      {/* 13 Dark Pattern Categories */}
      <section id="categories" className="py-20 bg-white border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              13 Recognized Dark Pattern Categories
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Compliant with the Central Consumer Protection Authority (CCPA) Guidelines, 2023 for Prevention and Regulation of Dark Patterns.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CATEGORIES.map((cat, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 hover:bg-white hover:shadow-md transition">
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700 text-xs font-bold">
                    {idx + 1}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{cat.name}</h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{cat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security Features Overview */}
      <section id="security" className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Enterprise Hardening</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Engineered with 20 Comprehensive Security Controls
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Built with security-first architecture including defense against SSRF, IDOR, SQL injection, and credential theft.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="rounded-xl bg-blue-100 p-3 w-fit text-blue-600 mb-4">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">SSRF Defense Shield</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Pre-flight DNS resolution, private IP blocklists (RFC 1918, link-local, cloud metadata 169.254.169.254), hop-by-hop redirect re-validation, and 5MB streaming bounds.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="rounded-xl bg-emerald-100 p-3 w-fit text-emerald-600 mb-4">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Anti-IDOR & Scoped Queries</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Zero horizontal privilege escalation. All database queries for scans, reports, and downloads enforce user ownership checks at the controller level.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="rounded-xl bg-purple-100 p-3 w-fit text-purple-600 mb-4">
                <Chrome className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Zero-Credential Extension</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                The Chrome Manifest V3 content script strictly ignores password inputs, credit cards, CVVs, and private form elements, analyzing only public UI text.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-600" />
            <span className="font-bold text-slate-900">NudgeShield Platform</span>
          </div>
          <p className="text-xs text-slate-500">
            &copy; {new Date().getFullYear()} NudgeShield. All rights reserved.
          </p>
          <div className="flex gap-4 text-xs font-medium text-slate-600">
            <Link to="/security-dashboard" className="hover:text-blue-600">Security SOC</Link>
            <Link to="/login" className="hover:text-blue-600">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

