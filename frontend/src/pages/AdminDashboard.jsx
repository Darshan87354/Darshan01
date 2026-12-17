import React, { useState, useEffect } from "react";
import api from "../api";
import {
  Lock, Users, ShieldAlert, Sliders, Activity, Plus,
  CheckCircle2, XCircle, Trash2, Edit2, RefreshCw
} from "lucide-react";

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("users");
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [rules, setRules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Rule Form Modal State
  const [showAddRule, setShowAddRule] = useState(false);
  const [newRule, setNewRule] = useState({
    rule_code: "RULE_CUSTOM_",
    name: "",
    category: "False Urgency",
    pattern_regex: "",
    description: "",
    explanation_template: "",
    severity_weight: 1.0,
    default_confidence: 0.85,
    is_active: true,
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [mRes, uRes, rRes, lRes] = await Promise.all([
        api.get("/admin/metrics"),
        api.get("/admin/users"),
        api.get("/admin/rules"),
        api.get("/admin/activity-logs"),
      ]);
      setMetrics(mRes.data);
      setUsers(uRes.data.users || []);
      setRules(rRes.data.rules || []);
      setLogs(lRes.data.logs || []);
    } catch (err) {
      console.error("Failed to load admin data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggleUserStatus = async (userId, currentStatus) => {
    try {
      await api.put(`/admin/users/${userId}`, { is_active: !currentStatus });
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to update user status.");
    }
  };

  const handleToggleUserRole = async (userId, currentRole) => {
    const newRole = currentRole === "admin" ? "user" : "admin";
    if (!window.confirm(`Change user role to ${newRole}?`)) return;
    try {
      await api.put(`/admin/users/${userId}`, { role: newRole });
      fetchData();
    } catch (err) {
      alert("Failed to update role.");
    }
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/rules", newRule);
      setShowAddRule(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to create rule.");
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!window.confirm("Are you sure you want to delete this custom rule?")) return;
    try {
      await api.delete(`/admin/rules/${ruleId}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.error || "Failed to delete rule.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-black text-slate-900">Administrative Governance Console</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            RBAC-protected management of users, rules, and security audit logs.
          </p>
        </div>

        <button
          onClick={fetchData}
          title="Refresh console"
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Users</span>
          <div className="text-3xl font-black text-slate-900 mt-1">{metrics?.total_users || 0}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Audits</span>
          <div className="text-3xl font-black text-slate-900 mt-1">{metrics?.total_scans || 0}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Detections</span>
          <div className="text-3xl font-black text-slate-900 mt-1">{metrics?.total_detections || 0}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Critical Detections</span>
          <div className="text-3xl font-black text-rose-600 mt-1">{metrics?.critical_detections || 0}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 mb-6">
        <button
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs font-bold transition ${
            activeTab === "users"
              ? "border-purple-600 text-purple-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" /> Users Management ({users.length})
        </button>
        <button
          onClick={() => setActiveTab("rules")}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs font-bold transition ${
            activeTab === "rules"
              ? "border-purple-600 text-purple-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Sliders className="h-4 w-4" /> Detection Rules ({rules.length})
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs font-bold transition ${
            activeTab === "logs"
              ? "border-purple-600 text-purple-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Activity className="h-4 w-4" /> System Audit Logs
        </button>
      </div>

      {/* Tab 1: Users */}
      {activeTab === "users" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-bold">User</th>
                  <th className="px-4 py-3 font-bold">Email</th>
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Joined</th>
                  <th className="px-6 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition">
                    <td className="px-6 py-4 font-bold text-slate-900">{u.username}</td>
                    <td className="px-4 py-4 text-slate-600">{u.email}</td>
                    <td className="px-4 py-4">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        u.role === "admin" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                      }`}>
                        {u.is_active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-slate-500 text-[11px]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleToggleUserRole(u.id, u.role)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition"
                        >
                          Switch to {u.role === "admin" ? "User" : "Admin"}
                        </button>
                        <button
                          onClick={() => handleToggleUserStatus(u.id, u.is_active)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            u.is_active
                              ? "border border-rose-200 text-rose-600 hover:bg-rose-50"
                              : "border border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          {u.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Rules */}
      {activeTab === "rules" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddRule(true)}
              className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500 transition shadow-sm"
            >
              <Plus className="h-4 w-4" /> Add Custom Detection Rule
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-6 py-3 font-bold">Rule Code</th>
                    <th className="px-4 py-3 font-bold">Category</th>
                    <th className="px-4 py-3 font-bold">Name & Regex Pattern</th>
                    <th className="px-4 py-3 font-bold">Severity</th>
                    <th className="px-4 py-3 font-bold">Type</th>
                    <th className="px-6 py-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rules.map((r, i) => (
                    <tr key={r.id || i} className="hover:bg-slate-50 transition">
                      <td className="px-6 py-4 font-mono font-bold text-slate-900">{r.rule_code}</td>
                      <td className="px-4 py-4 font-semibold text-blue-600">{r.category}</td>
                      <td className="px-4 py-4 max-w-md">
                        <div className="font-bold text-slate-800">{r.name}</div>
                        <div className="font-mono text-[10px] text-slate-500 truncate mt-0.5">{r.pattern_regex}</div>
                      </td>
                      <td className="px-4 py-4 capitalize font-semibold text-slate-700">
                        {r.severity || "medium"}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.is_builtin ? "bg-slate-100 text-slate-600" : "bg-purple-100 text-purple-700"
                        }`}>
                          {r.is_builtin ? "Built-in" : "Custom"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {!r.is_builtin && (
                          <button
                            onClick={() => handleDeleteRule(r.id)}
                            className="rounded-lg border border-rose-200 p-1 text-rose-500 hover:bg-rose-50 transition"
                            title="Delete Rule"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: System Activity Logs */}
      {activeTab === "logs" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-bold">Action</th>
                  <th className="px-4 py-3 font-bold">Operator</th>
                  <th className="px-4 py-3 font-bold">Details</th>
                  <th className="px-4 py-3 font-bold">IP Address</th>
                  <th className="px-6 py-3 font-bold text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 transition">
                    <td className="px-6 py-4 font-mono font-bold text-purple-700">{l.action}</td>
                    <td className="px-4 py-4 font-semibold text-slate-800">{l.username}</td>
                    <td className="px-4 py-4 text-slate-600 max-w-md truncate">{l.details}</td>
                    <td className="px-4 py-4 font-mono text-[11px] text-slate-500">{l.ip_address || "127.0.0.1"}</td>
                    <td className="px-6 py-4 text-right text-slate-400 text-[11px]">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add Custom Rule */}
      {showAddRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 mb-4">Add Custom Detection Rule</h3>
            <form onSubmit={handleAddRule} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                  Rule Code
                </label>
                <input
                  type="text"
                  required
                  value={newRule.rule_code}
                  onChange={(e) => setNewRule({ ...newRule, rule_code: e.target.value })}
                  placeholder="RULE_CUSTOM_01"
                  className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                  Rule Name
                </label>
                <input
                  type="text"
                  required
                  value={newRule.name}
                  onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                  placeholder="e.g. Flight Seat Selection Charge Surcharge"
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                  Dark Pattern Category
                </label>
                <select
                  value={newRule.category}
                  onChange={(e) => setNewRule({ ...newRule, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:outline-none"
                >
                  <option value="False Urgency">False Urgency</option>
                  <option value="Basket Sneaking">Basket Sneaking</option>
                  <option value="Confirm Shaming">Confirm Shaming</option>
                  <option value="Forced Action">Forced Action</option>
                  <option value="Subscription Trap">Subscription Trap</option>
                  <option value="Interface Interference">Interface Interference</option>
                  <option value="Bait and Switch">Bait and Switch</option>
                  <option value="Drip Pricing">Drip Pricing</option>
                  <option value="Disguised Advertisement">Disguised Advertisement</option>
                  <option value="Nagging">Nagging</option>
                  <option value="Trick Questions">Trick Questions</option>
                  <option value="SaaS Billing">SaaS Billing</option>
                  <option value="Rogue Malware">Rogue Malware</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                  Regex Pattern
                </label>
                <input
                  type="text"
                  required
                  value={newRule.pattern_regex}
                  onChange={(e) => setNewRule({ ...newRule, pattern_regex: e.target.value })}
                  placeholder="(seat\s+selection\s+fee|auto-assigned\s+fee)"
                  className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                  Explanation Template
                </label>
                <textarea
                  required
                  rows={2}
                  value={newRule.explanation_template}
                  onChange={(e) => {
                    setNewRule({
                      ...newRule,
                      explanation_template: e.target.value,
                      description: e.target.value,
                    });
                  }}
                  placeholder="Explain why this UI pattern is coercive or misleading..."
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddRule(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-purple-600 px-5 py-2 font-bold text-white hover:bg-purple-500 shadow-sm"
                >
                  Save Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

