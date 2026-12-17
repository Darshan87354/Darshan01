import React, { useState } from "react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import {
  User, Key, Chrome, Lock, Copy, CheckCircle2,
  AlertCircle, ShieldCheck, RefreshCw
} from "lucide-react";

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();

  // Extension API Key state
  const [apiKey, setApiKey] = useState(user?.api_key || "");
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);

  const handleGenerateApiKey = async () => {
    setGeneratingKey(true);
    try {
      const res = await api.post("/auth/api-key");
      setApiKey(res.data.api_key);
      await refreshProfile();
    } catch (err) {
      alert("Failed to generate API key.");
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleCopyKey = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg("");
    setPwdError("");
    setChangingPwd(true);

    try {
      await api.put("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPwdMsg("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPwdError(err.response?.data?.error || "Failed to update password.");
    } finally {
      setChangingPwd(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black text-slate-900">User Profile & Extension Pairing</h1>
        <p className="mt-1 text-xs text-slate-500">
          Manage credentials, security settings, and connect the Chrome Manifest V3 browser extension.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white font-extrabold text-xl mb-4">
            {user?.username?.[0]?.toUpperCase() || "U"}
          </div>
          <h2 className="text-lg font-bold text-slate-900">{user?.username}</h2>
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>

          <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Account Role</span>
              <span className="font-bold uppercase text-blue-600">{user?.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Account ID</span>
              <span className="font-mono text-slate-700">#{user?.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Joined</span>
              <span className="text-slate-700">{new Date(user?.created_at || Date.now()).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        {/* Browser Extension Pairing Card */}
        <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Chrome className="h-5 w-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Chrome Browser Extension Pairing</h3>
          </div>
          <p className="text-xs text-slate-600 mb-4">
            Authenticate the NudgeShield Manifest V3 browser extension to enable 1-click real-time DOM analysis while you browse.
          </p>

          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 mb-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Personal Extension API Key
            </span>
            {apiKey ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={apiKey}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
                >
                  {copiedKey ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey ? "Copied" : "Copy"}
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No API key generated yet.</p>
            )}

            <button
              type="button"
              onClick={handleGenerateApiKey}
              disabled={generatingKey}
              className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <RefreshCw className={`h-3 w-3 ${generatingKey ? "animate-spin" : ""}`} />
              {apiKey ? "Regenerate New Token" : "Generate Extension Token"}
            </button>
          </div>

          <div className="rounded-xl bg-blue-50/70 p-4 border border-blue-200 text-xs text-blue-950">
            <h4 className="font-bold text-blue-900 mb-1">How to Load the Extension:</h4>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-blue-900">
              <li>Open Chrome / Brave / Edge and navigate to <code className="bg-white px-1 py-0.5 rounded">chrome://extensions</code></li>
              <li>Toggle <b>Developer mode</b> (top right switch).</li>
              <li>Click <b>Load unpacked</b> and select the <code className="bg-white px-1 py-0.5 rounded">extension/</code> directory from this project.</li>
              <li>Open the NudgeShield extension popup, switch to <b>Settings</b>, and paste your API key above.</li>
            </ol>
          </div>
        </div>

        {/* Change Password Form */}
        <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <Lock className="h-5 w-5 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">Change Account Password</h3>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Enforced by PBKDF2:SHA256 password hashing with salt (Security Control 2).
          </p>

          {pwdMsg && (
            <div className="mb-4 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 border border-emerald-200">
              {pwdMsg}
            </div>
          )}
          {pwdError && (
            <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-800 border border-red-200">
              {pwdError}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl text-xs">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-slate-300 p-2.5 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                New Password (Min 8 chars, 1 Upper, 1 Digit)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-slate-300 p-2.5 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={changingPwd}
                className="rounded-xl bg-blue-600 px-5 py-2 font-bold text-white hover:bg-blue-500 transition shadow-sm disabled:opacity-50"
              >
                {changingPwd ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

