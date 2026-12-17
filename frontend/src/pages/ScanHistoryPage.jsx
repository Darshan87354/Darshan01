import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import {
  History, Search, Filter, ExternalLink, Trash2,
  ChevronLeft, ChevronRight, Shield, AlertTriangle
} from "lucide-react";

export default function ScanHistoryPage() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalScans, setTotalScans] = useState(0);

  const fetchScans = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        per_page: "15",
      });
      if (search) params.append("q", search);

      const res = await api.get(`/scans?${params.toString()}`);
      setScans(res.data.scans || []);
      setTotalPages(res.data.pages || 1);
      setTotalScans(res.data.total || 0);
    } catch (err) {
      console.error("Failed to fetch scan history", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScans();
  }, [page, search]);

  const handleDelete = async (id, e) => {
    e.preventDefault();
    if (!window.confirm(`Delete scan #${id}?`)) return;
    try {
      await api.delete(`/scans/${id}`);
      fetchScans();
    } catch (err) {
      alert("Failed to delete scan.");
    }
  };

  // Client-side filter by risk level if selected
  const filteredScans = scans.filter((s) => {
    if (riskFilter === "all") return true;
    return (s.risk_level || "").toLowerCase() === riskFilter;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Scan History</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {totalScans} total audits recorded under your account
          </p>
        </div>
        <Link
          to="/new-scan"
          className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 transition shadow-sm"
        >
          + New Audit
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by URL or page title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">All Risk Levels</option>
          <option value="safe">Safe (0-15)</option>
          <option value="low">Low (16-35)</option>
          <option value="medium">Medium (36-65)</option>
          <option value="high">High (66-85)</option>
          <option value="critical">Critical (86-100)</option>
        </select>
      </div>

      {/* Scans Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex h-64 items-center justify-center text-xs text-slate-400">
            Loading audits...
          </div>
        ) : filteredScans.length === 0 ? (
          <div className="p-12 text-center">
            <History className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            <h3 className="text-sm font-bold text-slate-700">No Audits Found</h3>
            <p className="text-xs text-slate-400 mt-1">Try adjusting your search criteria or launch a new scan.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-bold">Target / Page</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Detections</th>
                  <th className="px-4 py-3 font-bold">Risk Level</th>
                  <th className="px-4 py-3 font-bold">Date</th>
                  <th className="px-6 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredScans.map((scan) => (
                  <tr key={scan.id} className="hover:bg-slate-50 transition">
                    <td className="px-6 py-4 max-w-xs truncate">
                      <Link
                        to={`/scans/${scan.id}`}
                        className="font-bold text-slate-900 hover:text-blue-600 truncate block"
                      >
                        {scan.page_title || scan.target_url || "DOM Snippet"}
                      </Link>
                      <span className="text-[11px] text-slate-400 truncate block font-mono">
                        {scan.target_url || "Local Snippet"}
                      </span>
                    </td>
                    <td className="px-4 py-4 uppercase font-mono text-[10px] text-slate-500">
                      {scan.scan_type}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 capitalize">
                        {scan.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-700">
                      {scan.total_detections}
                    </td>
                    <td className="px-4 py-4">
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
                    </td>
                    <td className="px-4 py-4 text-slate-500 text-[11px]">
                      {new Date(scan.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/scans/${scan.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition"
                          title="View Report"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          onClick={(e) => handleDelete(scan.id, e)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-500 hover:bg-rose-50 transition"
                          title="Delete Scan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3">
            <span className="text-xs text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

