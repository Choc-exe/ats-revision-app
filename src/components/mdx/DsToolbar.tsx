"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Square, Timer } from "lucide-react";
import PrintPdfButton from "@/components/mdx/PrintPdfButton";
import { formatTime, useCountdown } from "@/components/modules/useCountdown";
import { formatDuration } from "@/lib/ds";

export default function DsToolbar({ minutes }: { minutes: number }) {
  const [allOpen, setAllOpen] = useState(false);
  const [over, setOver] = useState(false);
  const countdown = useCountdown(() => setOver(true));

  const toggleAll = () => {
    const next = !allOpen;
    setAllOpen(next);
    window.dispatchEvent(new CustomEvent("ats-ds-toggle-all", { detail: { open: next } }));
  };

  const button =
    "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer";
  return (
    <div className="no-print space-y-2 mb-6">
      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setOver(false);
            if (countdown.running) countdown.stop();
            else countdown.start(minutes * 60);
          }}
          className={`${button} col-span-2 sm:mr-auto`}
        >
          {countdown.running ? <Square className="w-3.5 h-3.5" /> : <Timer className="w-3.5 h-3.5" />}
          {countdown.running ? "Arrêter le chrono" : `Démarrer le chrono, ${formatDuration(minutes)}`}
        </button>
        <button type="button" onClick={toggleAll} className={button}>
          {allOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {allOpen ? "Cacher les corrigés" : "Tous les corrigés"}
        </button>
        <PrintPdfButton label="Sujet en PDF" />
      </div>
      {over && (
        <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 p-3 text-sm font-bold text-red-700 dark:text-red-300">
          Temps écoulé. Pose ton stylo, puis note-toi en bas de la page avec le corrigé.
        </p>
      )}
      {countdown.running && (
        <p
          role="timer"
          className="fixed bottom-4 left-3 sm:left-1/2 sm:-translate-x-1/2 z-40 rounded-full bg-slate-900 dark:bg-slate-100 px-5 py-2.5 font-mono text-base font-bold text-white dark:text-slate-900 shadow-lg"
        >
          {formatTime(countdown.remaining)}
        </p>
      )}
    </div>
  );
}
