import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import {
  BarChart3, Download, RefreshCw, ShieldAlert, CheckCircle2,
  Activity, Globe, Layers, TrendingUp
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar, Line, Doughnut } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function AnalyticsPage() {
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [scope, setScope] = useState("personal");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const fetchAnalytics = async (targetScope = scope) => {
    try {
      setLoading(true);
      const res = await api.get(`/analytics/overview?scope=${targetScope}`);
      setData(res.data);
    } catch (err) {
      console.error("Failed to fetch analytics", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(scope);
  }, [scope]);

  const handleExportPdf = async () => {
    setDownloading(true);
    try {
      const response = await api.get(`/analytics/export/pdf?scope=${scope}`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `NudgeShield_Executive_Analytics_${scope}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert("Failed to generate analytics PDF report.");
    } finally {
      setDownloading(false);
    }
  };

  const summary = data?.summary || {};
  const fourCounts = data?.four_category_counts || {};
  const categoryCounts = data?.category_counts || {};
  const riskDist = data?.risk_distribution || {};
  const timeline = data?.timeline || [];
  const topDomains = data?.top_domains || [];

  const fourCategoryChartData = {
    labels: Object.keys(fourCounts),
    datasets: [
      {
        label: "Detections",
        data: Object.values(fourCounts),
        backgroundColor: ["#f97316", "#ef4444", "#8b5cf6", "#2563eb"],
        borderRadius: 8,
      },
    ],
  };

  const timelineChartData = {
    labels: timeline.map((t) => t.date),
    datasets: [
      {
        label: "Avg Risk Score",
        data: timeline.map((t) => t.avg_risk_score),
        borderColor: "#2563eb",
        backgroundColor: "rgba(37, 99, 235, 0.12)",
        fill: true,
        tension: 0.35,
      },
      {
        label: "Detections",
        data: timeline.map((t) => t.detections),
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.08)",
        fill: false,
        tension: 0.35,
      },
    ],
  };

  const riskDoughnutData = {
    labels: ["Safe", "Low", "Medium", "High", "Critical"],
    datasets: [
      {
        data: [
          riskDist.safe || 0,
          riskDist.low || 0,
          riskDist.medium || 0,
          riskDist.high || 0,
          riskDist.critical || 0,
        ],
        backgroundColor: ["#10b981", "#eab308", "#f97316", "#f43f5e", "#b91c1c"],
        borderWidth: 2,
        borderColor: "#ffffff",
      },
    ],
  };

  const detailedEntries = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
  const detailedBarData = {
    labels: detailedEntries.map(([k]) => k),
    datasets: [
      {
        label: "Occurrences",
        data: detailedEntries.map(([, v]) => v),
        backgroundColor: "#0f172a",
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
              Phase 6 Telemetry
            </span>
            <span className="text-xs text-slate-400">Executive Reporting</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 flex items-center gap-2.5">
            <BarChart3 className="h-7 w-7 text-blue-600" />
            Analytics Dashboard &amp; PDF Reporting
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Cross-scan dark pattern distributions, risk score trends, domain leaderboards, and exportable PDF audit summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
              <button
                onClick={() => setScope("personal")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  scope === "personal" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                My Scans
              </button>
              <button
                onClick={() => setScope("all")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  scope === "all" ? "bg-purple-600 text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Platform-Wide
              </button>
            </div>
          )}

          <button
            onClick={handleExportPdf}
            disabled={downloading || loading}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 transition"
          >
            <Download className="h-4 w-4" />
            {downloading ? "Generating Executive PDF..." : "Export Analytics PDF"}
          </button>

          <button
            onClick={() => fetchAnalytics(scope)}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 transition"
            title="Refresh analytics"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Audited Pages</span>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-3xl font-black text-slate-900">{summary.total_scans || 0}</span>
            <Activity className="h-5 w-5 text-blue-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Patterns Flagged</span>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-3xl font-black text-rose-600">{summary.total_detections || 0}</span>
            <Layers className="h-5 w-5 text-rose-500" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Mean Risk Score</span>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-3xl font-black text-slate-900">
              {summary.avg_risk_score || 0}<span className="text-xs text-slate-400">/100</span>
            </span>
            <TrendingUp className="h-5 w-5 text-indigo-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">High / Critical Risk</span>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-3xl font-black text-amber-600">{summary.high_risk_count || 0}</span>
            <ShieldAlert className="h-5 w-5 text-amber-500" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Clean Websites</span>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-3xl font-black text-emerald-600">{summary.clean_count || 0}</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          </div>
        </div>
      </div>

      {/* Charts Grid Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900 mb-1">Risk Score &amp; Detection Trend</h3>
          <p className="text-xs text-slate-400 mb-4">Daily average risk score and flagged pattern count</p>
          <div className="h-64">
            {timeline.length > 0 ? (
              <Line
                data={timelineChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: "bottom" } },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Run a scan to populate time-series telemetry.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900 mb-1">Risk Tier Distribution</h3>
          <p className="text-xs text-slate-400 mb-4">Breakdown of audited sites by risk classification</p>
          <div className="h-64 flex items-center justify-center">
            <Doughnut
              data={riskDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: "65%",
                plugins: { legend: { position: "bottom" } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Charts Grid Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900 mb-1">Four-Category Core Detection Breakdown</h3>
          <p className="text-xs text-slate-400 mb-4">Aggregated across Urgency, Sneaking, Forced Action &amp; Deceptive Content</p>
          <div className="h-64">
            <Bar
              data={fourCategoryChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900 mb-1">Detailed 13-Category Breakdown</h3>
          <p className="text-xs text-slate-400 mb-4">Most frequently identified specific dark pattern classes</p>
          <div className="h-64">
            {detailedEntries.length > 0 ? (
              <Bar
                data={detailedBarData}
                options={{
                  indexAxis: "y",
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No specific category detections recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Audited Domains Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Globe className="h-4 w-4 text-blue-600" />
              Top Audited Domains &amp; Risk Leaderboard
            </h3>
            <p className="text-xs text-slate-400">Domains ranked by average risk score and total detections</p>
          </div>
          <Link to="/history" className="text-xs font-bold text-blue-600 hover:underline">
            View Full Scan History &rarr;
          </Link>
        </div>

        {topDomains.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No domains audited yet. Start a scan to see domain rankings.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-6 py-3">Hostname / Source</th>
                  <th className="px-6 py-3">Total Audits</th>
                  <th className="px-6 py-3">Total Detections</th>
                  <th className="px-6 py-3">Avg Risk Score</th>
                  <th className="px-6 py-3">Peak Risk Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topDomains.map((d, i) => (
                  <tr key={i} className="hover:bg-slate-50/70 transition">
                    <td className="px-6 py-3 font-mono font-bold text-slate-800">{d.domain}</td>
                    <td className="px-6 py-3 text-slate-600">{d.scan_count}</td>
                    <td className="px-6 py-3 font-semibold text-rose-600">{d.total_detections}</td>
                    <td className="px-6 py-3 font-bold text-slate-900">{d.avg_risk_score}/100</td>
                    <td className="px-6 py-3 font-bold text-slate-700">{d.max_risk_score}/100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
