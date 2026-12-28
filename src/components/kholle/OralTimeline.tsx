import React from "react";
import { formatTime } from "@/components/modules/useCountdown";
import type { OralFormat } from "@/lib/kholles";
import { subjectStyle } from "@/lib/subject-style";

interface OralTimelineProps {
  oral: OralFormat;
  /** Partie en cours : -1 avant le départ, puis le rang de la partie, et enfin la note. */
  step: number;
  /** Secondes restantes dans la partie en cours. */
  remaining?: number;
}

/** L'oral vu comme une frise : chaque partie a une largeur qui suit sa durée, et se remplit avec le temps. */
export default function OralTimeline({ oral, step, remaining = 0 }: OralTimelineProps) {
  const { bar } = subjectStyle(oral.id);
  // Trois parties ne tiennent pas en largeur sur un téléphone : pendant l'oral, seule celle en cours garde son nom.
  const short = oral.phases.length > 2 && step >= 0;
  const columns = oral.phases.map((phase, index) => `minmax(${short && index !== step ? 0 : "max-content"}, ${phase.minutes}fr)`).join(" ");
  const block = "relative overflow-hidden rounded-lg flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-bold whitespace-nowrap";
  return (
    <ol className="grid gap-1" style={{ gridTemplateColumns: `${columns} max-content` }}>
      {oral.phases.map((phase, index) => {
        const active = index === step;
        const done = index < step ? 1 : active ? 1 - remaining / (phase.minutes * 60) : 0;
        return (
          <li key={phase.id} aria-current={active ? "step" : undefined} className={`${block} ${step >= 0 && index > step ? "text-slate-600 dark:text-slate-400" : "text-slate-900 dark:text-white"}`}>
            <span aria-hidden className={`absolute inset-0 opacity-15 dark:opacity-20 ${bar}`} />
            <span
              aria-hidden
              className={`absolute inset-y-0 left-0 opacity-30 dark:opacity-40 transition-[width] duration-500 ease-linear motion-reduce:transition-none ${bar}`}
              style={{ width: `${100 * done}%` }}
            />
            <span className={`relative ${short && !active ? "max-sm:sr-only" : ""}`}>{phase.label}</span>
            <span className="relative font-semibold tabular-nums">
              {active ? formatTime(remaining) : <span className="max-sm:hidden">{phase.minutes} min</span>}
            </span>
          </li>
        );
      })}
      <li
        aria-current={step === oral.phases.length ? "step" : undefined}
        className={`${block} ${step === oral.phases.length ? "text-white" : "text-slate-600 dark:text-slate-400"}`}
      >
        <span aria-hidden className={`absolute inset-0 ${step === oral.phases.length ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-600 opacity-40"}`} />
        <span className="relative">Note</span>
      </li>
    </ol>
  );
}
