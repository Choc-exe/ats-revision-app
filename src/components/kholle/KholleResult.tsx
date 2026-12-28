"use client";

import React, { useEffect, useState } from "react";
import { Dices, RotateCcw } from "lucide-react";
import { formatScore } from "@/lib/ds";

interface KholleResultProps {
  score: number;
  lines: { label: string; score: number; max: number }[];
  /** Remarque sous la note : exercice changé, indices demandés. */
  notes: string[];
  onDraw: () => void;
  onRestart: () => void;
}

const RADIUS = 44;
const LENGTH = 2 * Math.PI * RADIUS;

/** Note de l'oral : l'anneau se remplit, puis le détail de chaque exercice. */
export default function KholleResult({ score, lines, notes, onDraw, onRestart }: KholleResultProps) {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const shown = Math.round(score * 2) / 2;
  const button = "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold cursor-pointer";
  return (
    <section
      aria-labelledby="note-khôlle"
      className="no-print step-in rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden>
            <circle cx={50} cy={50} r={RADIUS} strokeWidth={8} className="fill-none stroke-slate-200 dark:stroke-slate-700" />
            <circle
              cx={50}
              cy={50}
              r={RADIUS}
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              strokeDashoffset={filled ? LENGTH * (1 - shown / 20) : LENGTH}
              className={`fill-none stroke-blue-600 dark:stroke-sky-400 transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none ${shown === 0 ? "opacity-0" : ""}`}
            />
          </svg>
          <p className="absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-3xl font-extrabold leading-none tabular-nums text-slate-900 dark:text-white">{formatScore(shown)}</strong>
            <span className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400">sur 20</span>
          </p>
        </div>
        <div className="w-full min-w-0">
          <h2 id="note-khôlle" className="text-lg font-extrabold text-slate-900 dark:text-white">
            Ta note
          </h2>
          <ul className="mt-1 divide-y divide-slate-200 dark:divide-slate-800">
            {lines.map((line) => (
              <li key={line.label} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                <span className="min-w-0 text-slate-800 dark:text-slate-200">{line.label}</span>
                <span className="shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatScore(Math.round(line.score * 2) / 2)} / {line.max}
                </span>
              </li>
            ))}
          </ul>
          {notes.map((note) => (
            <p key={note} className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {note}
            </p>
          ))}
        </div>
      </div>
      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
        <button
          type="button"
          onClick={onRestart}
          className={`${button} border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-blue-500`}
        >
          <RotateCcw className="w-4 h-4" /> Refaire cette khôlle
        </button>
        <button type="button" onClick={onDraw} className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}>
          <Dices className="w-4 h-4" /> Nouveau tirage
        </button>
      </div>
    </section>
  );
}
