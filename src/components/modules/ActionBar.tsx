import React from "react";

/**
 * Barre collée en bas de l'écran : le bouton principal reste visible même quand le corrigé est long.
 * « hint » rappelle la touche du clavier, sur ordinateur seulement.
 */
export default function ActionBar({ hint, children }: { hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="no-print page-ground sticky bottom-0 z-20 -mx-3 sm:mx-0 px-3 sm:px-0 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
      <span className="hidden lg:block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
      <div className="flex-1 lg:flex-none flex items-center justify-end gap-3">{children}</div>
    </div>
  );
}

export function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-block min-w-5 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-sans text-xs font-semibold text-slate-700 dark:text-slate-200">
      {children}
    </kbd>
  );
}
