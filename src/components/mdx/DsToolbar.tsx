"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import PrintPdfButton from "@/components/mdx/PrintPdfButton";

export default function DsToolbar() {
  const [allOpen, setAllOpen] = useState(false);

  const toggleAll = () => {
    const next = !allOpen;
    setAllOpen(next);
    window.dispatchEvent(
      new CustomEvent("ats-ds-toggle-all", { detail: { open: next } })
    );
  };

  return (
    <div className="no-print flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={toggleAll}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-2xs"
      >
        {allOpen ? (
          <>
            <EyeOff className="w-3.5 h-3.5" />
            <span>Masquer les corrigés</span>
          </>
        ) : (
          <>
            <Eye className="w-3.5 h-3.5" />
            <span>Afficher tous les corrigés</span>
          </>
        )}
      </button>
      <PrintPdfButton label="Imprimer le sujet (PDF)" />
    </div>
  );
}
