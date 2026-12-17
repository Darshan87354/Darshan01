import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Shield, ShieldCheck, Activity, Search, History, BarChart3, Code2, LogOut, Lock } from "lucide-react";

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to={isAuthenticated ? "/dashboard" : "/"} className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-md shadow-blue-500/20">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-black tracking-tight text-slate-900">
              Nudge<span className="text-blue-600">Shield</span>
            </span>
          </div>
        </Link>

        {/* Center Nav Links */}
        <div className="hidden md:flex items-center gap-1 text-sm font-medium">
          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/dashboard") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Activity className="h-4 w-4" /> Dashboard
              </Link>
              <Link
                to="/new-scan"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/new-scan") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Search className="h-4 w-4" /> Scan Website
              </Link>
              <Link
                to="/history"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/history") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <History className="h-4 w-4" /> History
              </Link>
              <Link
                to="/analytics"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/analytics") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <BarChart3 className="h-4 w-4 text-blue-600" /> Analytics
              </Link>
              <Link
                to="/developer"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/developer") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Code2 className="h-4 w-4 text-indigo-600" /> API
              </Link>
              <Link
                to="/security-dashboard"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                  isActive("/security-dashboard") ? "bg-blue-50 text-blue-700 font-semibold" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Security SOC
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition ${
                    isActive("/admin") ? "bg-purple-50 text-purple-700 font-semibold" : "text-purple-600 hover:text-purple-900 hover:bg-purple-50"
                  }`}
                >
                  <Lock className="h-4 w-4" /> Admin Console
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/" className="px-3 py-1.5 text-slate-600 hover:text-slate-900">
                Overview
              </Link>
              <a href="#categories" className="px-3 py-1.5 text-slate-600 hover:text-slate-900">
                13 Categories
              </a>
              <a href="#security" className="px-3 py-1.5 text-slate-600 hover:text-slate-900">
                Security Architecture
              </a>
            </>
          )}
        </div>

        {/* Right User Actions */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-2 pr-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-white transition"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-[10px]">
                  {user?.username?.[0]?.toUpperCase() || "U"}
                </div>
                <span>{user?.username}</span>
                <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                  isAdmin ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                }`}>
                  {user?.role}
                </span>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition"
              >
                Register Free
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

