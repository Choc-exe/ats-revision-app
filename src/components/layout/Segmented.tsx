"use client";

import React, { useState } from "react";

interface SegmentedProps<T extends string | number> {
  /** Ce que règle ce choix, lu par le lecteur d'écran. */
  label: string;
  options: readonly { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (id: NoInfer<T>) => void;
  /** Vrai si le choix remplace le contenu affiché en dessous. */
  tabs?: boolean;
  className?: string;
}

/** Un choix parmi quelques boutons de même largeur. La pastille glisse jusqu'au bouton cliqué. */
export default function Segmented<T extends string | number>({ label, options, value, onChange, tabs = false, className = "" }: SegmentedProps<T>) {
  // Rien ne glisse avant le premier clic : un réglage repris de la dernière visite est déjà à sa place.
  const [moved, setMoved] = useState(false);
  const count = options.length;
  const index = options.findIndex(({ id }) => id === value);

  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      className={`relative grid gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 ${className}`}
    >
      {index >= 0 && (
        <span
          aria-hidden="true"
          style={{ width: `calc((100% - ${(count + 1) / 4}rem) / ${count})`, transform: `translateX(calc(${index} * (100% + 0.25rem)))` }}
          className={`absolute inset-y-1 left-1 rounded-lg bg-white dark:bg-slate-950 shadow-sm ${
            moved ? "transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none" : ""
          }`}
        />
      )}
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? active : undefined}
            aria-pressed={tabs ? undefined : active}
            onClick={() => {
              setMoved(true);
              onChange(option.id);
            }}
            className={`relative flex items-center justify-center gap-2 rounded-lg px-1 py-2 text-sm ${count > 4 ? "max-sm:text-[13px]" : ""} font-bold tabular-nums cursor-pointer transition-colors duration-200 ${
              active ? "text-blue-700 dark:text-white" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
