import React from "react";
import { AlertTriangle } from "lucide-react";
import MathText from "./MathText";

interface WarningBoxProps {
  title?: string;
  children: React.ReactNode;
}

export default function WarningBox({
  title = "Piège classique",
  children,
}: WarningBoxProps) {
  return (
    <div className="print-keep-together print-warning my-6 rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="text-amber-600 shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-amber-800 mb-1"><MathText text={title} /></p>
          <div className="text-[0.95em] text-slate-700 leading-relaxed [&>*:last-child]:mb-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
