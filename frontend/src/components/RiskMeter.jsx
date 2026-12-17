import React from "react";
import { ShieldCheck, AlertTriangle, AlertOctagon, ShieldAlert } from "lucide-react";

export default function RiskMeter({ score = 0, level = "safe" }) {
  const normScore = Math.min(100, Math.max(0, Math.round(score)));
  const levelLower = (level || "safe").toLowerCase();

  const config = {
    safe: {
      color: "text-emerald-600",
      bg: "bg-emerald-50",
      border: "border-emerald-200",
      bar: "bg-emerald-500",
      badge: "bg-emerald-100 text-emerald-800",
      icon: ShieldCheck,
      label: "SAFE",
      desc: "Minimal to no deceptive patterns detected.",
    },
    low: {
      color: "text-amber-600",
      bg: "bg-amber-50",
      border: "border-amber-200",
      bar: "bg-amber-500",
      badge: "bg-amber-100 text-amber-800",
      icon: AlertTriangle,
      label: "LOW RISK",
      desc: "Mild pressure or minor opt-out asymmetry.",
    },
    medium: {
      color: "text-orange-600",
      bg: "bg-orange-50",
      border: "border-orange-200",
      bar: "bg-orange-500",
      badge: "bg-orange-100 text-orange-800",
      icon: AlertTriangle,
      label: "MEDIUM RISK",
      desc: "Multiple deceptive patterns or pre-selected choices.",
    },
    high: {
      color: "text-rose-600",
      bg: "bg-rose-50",
      border: "border-rose-200",
      bar: "bg-rose-500",
      badge: "bg-rose-100 text-rose-800",
      icon: AlertOctagon,
      label: "HIGH RISK",
      desc: "Significant manipulative design, drip pricing, or basket sneaking.",
    },
    critical: {
      color: "text-red-700",
      bg: "bg-red-50",
      border: "border-red-300",
      bar: "bg-red-600",
      badge: "bg-red-100 text-red-900 border border-red-200",
      icon: ShieldAlert,
      label: "CRITICAL RISK",
      desc: "Severe coercion, subscription trap, or deceptive price changes.",
    },
  }[levelLower] || {
    color: "text-slate-600",
    bg: "bg-slate-50",
    border: "border-slate-200",
    bar: "bg-slate-500",
    badge: "bg-slate-100 text-slate-800",
    icon: ShieldCheck,
    label: "UNKNOWN",
    desc: "Awaiting evaluation.",
  };

  const IconComponent = config.icon;

  return (
    <div className={`rounded-2xl border ${config.border} ${config.bg} p-6 shadow-sm`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className={`rounded-xl bg-white p-3.5 shadow-sm border ${config.border} ${config.color}`}>
            <IconComponent className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wider ${config.badge}`}>
                {config.label}
              </span>
              <span className="text-xs text-slate-400">Score Range: 0-100</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-700">{config.desc}</p>
          </div>
        </div>

        <div className="text-right sm:border-l sm:border-slate-200 sm:pl-6">
          <div className="flex items-baseline justify-end gap-1">
            <span className={`text-4xl font-extrabold tracking-tight ${config.color}`}>{normScore}</span>
            <span className="text-sm font-semibold text-slate-400">/100</span>
          </div>
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Deceptive Risk Index</span>
        </div>
      </div>

      {/* Progress Bar Gauge */}
      <div className="mt-5">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${config.bar}`}
            style={{ width: `${Math.max(4, normScore)}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[11px] font-semibold text-slate-400">
          <span>0 (Safe)</span>
          <span>35 (Low)</span>
          <span>65 (Medium)</span>
          <span>85 (High)</span>
          <span>100 (Critical)</span>
        </div>
      </div>
    </div>
  );
}

