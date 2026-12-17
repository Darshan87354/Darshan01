import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import {
  Activity, Search, ShieldAlert, CheckCircle2, AlertTriangle,
  ArrowRight, ExternalLink, RefreshCw, BarChart2, Shield
} from "lucide-react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function UserDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quickUrl, setQuickUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");

  const fetchScans = async () => {
    try {
      setLoading(true);
      const res = await api.get("/scans?per_page=10");
      setScans(res.data.scans || []);
    } catch (err) {
      console.error("Failed to load scans", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScans();
  }, []);

  const handleQuickScan = async (e) => {
    e.preventDefault();
    if (!quickUrl) return;
    setScanError("");
    setScanning(true);

    try {
      const res = await api.post("/scans", { target_url: quickUrl });
      navigate(`/scans/${res.data.id}`);
    } catch (err) {
      setScanError(err.response?.data?.reason || err.response?.data?.error || "Scanning failed.");
      setScanning(false);
    }
  };

  // Metrics
  const totalScans = scans.length;
  const highRiskScans = scans.filter((s) => ["high", "critical"].includes((s.risk_level || "").toLowerCase())).length;
  const cleanScans = scans.filter((s) => (s.risk_level || "").toLowerCase() === "safe").length;
  const avgScore = totalScans ? Math.round(scans.reduce((a, b) => a + (b.risk_score || 0), 0) / totalScans) : 0;

  // Chart data
  const chartData = {
    labels: ["Critical / High", "Medium", "Low", "Safe"],
    datasets: [
      {
        data: [
          scans.filter((s) => ["critical", "high"].includes(s.risk_level?.toLowerCase())).length || 0,
          scans.filter((s) => s.risk_level?.toLowerCase() === "medium").length || 0,
          scans.filter((s) => s.risk_level?.toLowerCase() === "low").length || 0,
          cleanScans || (totalScans === 0 ? 1 : 0),
        ],
        backgroundColor: ["#ef4444", "#f97316", "#eab308", "#10b981"],
        borderWidth: 2,
        borderColor: "#ffffff",
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Welcome back, <span className="text-blue-600">{user?.username}</span>
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Audit history, dark-pattern telemetry, and risk insights.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/new-scan"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500 transition"
          >
            <Search className="h-4 w-4" /> Start New Scan
          </Link>
          <button
            onClick={fetchScans}
            title="Refresh dashboard"
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 transition"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Scan Input Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm mb-8">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Fast URL Scanner (Protected by SSRF Shield)
        </h3>
        {scanError && (
          <div className="mb-3 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 border border-red-200">
            {scanError}
          </div>
        )}
        <form onSubmit={handleQuickScan} className="flex flex-col sm:flex-row gap-3">
          <input
            type="url"
            required
            placeholder="Enter e-commerce or booking URL (e.g., https://example.com/checkout)..."
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={scanning}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50 transition"
          >
            {scanning ? "Evaluating Page..." : "Inspect Website"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Scans</span>
            <Activity className="h-4 w-4 text-blue-500" />
          </div>
          <div className="text-3xl font-black text-slate-900">{totalScans}</div>
          <p className="mt-1 text-[11px] text-slate-400">Scoped exclusively to your account</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">High / Critical Risks</span>
            <ShieldAlert className="h-4 w-4 text-rose-500" />
          </div>
          <div className="text-3xl font-black text-rose-600">{highRiskScans}</div>
          <p className="mt-1 text-[11px] text-slate-400">Manipulative or deceptive interfaces</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Clean Webpages</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-black text-emerald-600">{cleanScans}</div>
          <p className="mt-1 text-[11px] text-slate-400">Zero dark patterns detected</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Avg Risk Score</span>
            <BarChart2 className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-black text-slate-900">{avgScore} <span className="text-xs font-normal text-slate-400">/100</span></div>
          <p className="mt-1 text-[11px] text-slate-400">Mean deceptive severity</p>
        </div>
      </div>

      {/* Main Section: Recent Scans + Risk Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Scans Table */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h3 className="text-sm font-bold text-slate-900">Recent Web Audits</h3>
            <Link to="/history" className="text-xs font-semibold text-blue-600 hover:underline">
              View All History &rarr;
            </Link>
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-400">
              Loading recent audits...
            </div>
          ) : scans.length === 0 ? (
            <div className="p-8 text-center">
              <Shield className="mx-auto h-8 w-8 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No scans conducted yet</p>
              <p className="text-xs text-slate-400 mt-1">Submit a URL above or paste an HTML snippet to start.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-x-auto">
              {scans.map((scan) => (
                <div key={scan.id} className="flex items-center justify-between p-4 hover:bg-slate-50 transition">
                  <div className="min-w-0 flex-1 pr-4">
                    <Link
                      to={`/scans/${scan.id}`}
                      className="font-bold text-xs text-slate-900 hover:text-blue-600 truncate block"
                    >
                      {scan.page_title || scan.target_url || "Direct Snippet Scan"}
                    </Link>
                    <span className="text-[11px] text-slate-400 truncate block mt-0.5">
                      {scan.target_url || "DOM Text Analysis"} &bull; {new Date(scan.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        scan.risk_level === "safe"
                          ? "bg-emerald-100 text-emerald-800"
                          : scan.risk_level === "low"
                          ? "bg-amber-100 text-amber-800"
                          : scan.risk_level === "medium"
                          ? "bg-orange-100 text-orange-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {scan.risk_level} ({Math.round(scan.risk_score)})
                    </span>
                    <Link
                      to={`/scans/${scan.id}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Risk Distribution Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Deceptive Risk Distribution</h3>
            <p className="text-xs text-slate-400 mb-6">Proportion of scanned pages by risk tier</p>
            <div className="mx-auto w-48 h-48 relative">
              <Doughnut
                data={chartData}
                options={{
                  cutout: "75%",
                  plugins: { legend: { display: false } },
                  maintainAspectRatio: false,
                }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-black text-slate-900">{totalScans}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Scans</span>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <Link
              to="/security-dashboard"
              className="flex items-center justify-between text-xs font-bold text-slate-700 hover:text-blue-600 transition"
            >
              <span>View Security Controls SOC</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

