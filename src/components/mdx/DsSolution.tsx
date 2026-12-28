"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronUp, FileCheck2 } from "lucide-react";

interface DsSolutionProps {
  title?: string;
  points?: string;
  children: React.ReactNode;
}

export default function DsSolution({
  title = "Voir le corrigé",
  points,
  children,
}: DsSolutionProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ open: boolean }>).detail;
      if (detail && typeof detail.open === "boolean") {
        setOpen(detail.open);
      }
    };
    window.addEventListener("ats-ds-toggle-all", handler);
    return () => window.removeEventListener("ats-ds-toggle-all", handler);
  }, []);

  return (
    <div
      className={`${open ? "" : "no-print "}my-5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="no-print w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          <FileCheck2 className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-400" />
          <span className="normal-case tracking-normal">{title}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {points && (
            <span className="px-2 py-0.5 rounded-sm text-[0.6875rem] font-mono font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 tabular-nums">
              {points}
            </span>
          )}
          {open ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </div>
      </button>

      {open && (
        <div className="min-w-0 px-4 sm:px-6 py-4 border-t border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 text-sm text-slate-800 dark:text-slate-200 space-y-2 [&>*:last-child]:mb-0">
          <p className="hidden print:block font-bold">{title}</p>
          {children}
        </div>
      )}
    </div>
  );
}
