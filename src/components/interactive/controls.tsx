"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { fmt, fmt3 } from "./Plot";

/** Petit bouton de choix : une valeur toute prête, ou une option parmi plusieurs. */
export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
        active
          ? "border-blue-600 dark:border-sky-400 bg-blue-50 dark:bg-sky-950 text-blue-800 dark:text-sky-300"
          : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500"
      }`}
    >
      {children}
    </button>
  );
}

interface SliderProps {
  id: string;
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  /** Curseur logarithmique, pour les grandeurs qui couvrent plusieurs décades. */
  log?: boolean;
  /** Écart entre deux valeurs, pour un nombre entier par exemple. Sinon, deux chiffres significatifs. */
  step?: number;
  onChange: (value: number) => void;
  presets?: number[];
}

export function Slider({ id, label, unit, value, min, max, log, step, onChange, presets = [] }: SliderProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const position = log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min);
  const fromPosition = (p: number) => (log ? min * (max / min) ** p : min + p * (max - min));
  const round = (x: number) => (step ? Number((Math.round(x / step) * step).toFixed(6)) : Number(x.toPrecision(2)));
  const commit = () => {
    const parsed = Number.parseFloat((draft ?? "").replace(",", "."));
    if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, step ? round(parsed) : parsed)));
    setDraft(null);
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          {label}
        </label>
        <span className="inline-flex items-center gap-1 text-sm text-slate-600 dark:text-slate-400">
          <input
            aria-label={`${label}, valeur exacte`}
            inputMode="decimal"
            value={draft ?? fmt3(value).replace(/\s/g, "")}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => draft !== null && commit()}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-right text-base sm:text-sm font-bold text-slate-900 dark:text-white"
          />
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={step ? step / (max - min) : 0.005}
        value={Math.min(1, Math.max(0, position))}
        onChange={(event) => onChange(round(fromPosition(Number(event.target.value))))}
        style={{ "--range-progress": `${Math.min(100, Math.max(0, position * 100)).toFixed(1)}%` } as React.CSSProperties}
        className="ats-range-slider"
      />
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <Chip key={preset} active={Math.abs(value - preset) < 1e-3} onClick={() => onChange(preset)}>
              {fmt(preset, 3)}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Remettre les valeurs de départ"
      title="Remettre les valeurs de départ"
      className="shrink-0 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
    >
      <RotateCcw className="w-4 h-4" />
    </button>
  );
}

/** Valeurs calculées, sous les réglages. */
export function Results({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5 text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-3">
          <dt className="text-slate-600 dark:text-slate-400">{name}</dt>
          <dd className="font-semibold text-right text-slate-900 dark:text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface WorkbenchProps {
  settings: React.ReactNode;
  charts: React.ReactNode;
  /** Texte, tableau ou formule sous les courbes. */
  details?: React.ReactNode;
}

/** Page d'un simulateur : réglages à gauche, courbes à droite. Sur téléphone, les courbes restent en haut pendant qu'on règle. */
export function Workbench({ settings, charts, details }: WorkbenchProps) {
  return (
    <div className="grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] gap-x-5 gap-y-4 items-start">
      <section className="order-2 lg:order-1 lg:row-span-2 lg:sticky lg:top-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        {settings}
      </section>
      <div className="order-1 lg:order-2 min-w-0 space-y-4 page-ground max-lg:sticky max-lg:top-14 max-lg:z-10 max-lg:pb-2">{charts}</div>
      {details && <div className="order-3 min-w-0 space-y-4">{details}</div>}
    </div>
  );
}
