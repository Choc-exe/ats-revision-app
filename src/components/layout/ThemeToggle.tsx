"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/** Le bouton dit ce qu'il va faire, pas l'état actuel. */
export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [isDark, setIsDark] = useState(false);

  // Au chargement, on lit la préférence sauvegardée (ou celle du système)
  useEffect(() => {
    const savedTheme = localStorage.getItem("ats-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

    if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
      document.documentElement.classList.add("dark");
      setIsDark(true);
    }
  }, []);

  const toggleTheme = () => {
    document.documentElement.classList.toggle("dark", !isDark);
    localStorage.setItem("ats-theme", isDark ? "light" : "dark");
    setIsDark(!isDark);
  };

  const label = isDark ? "Mode clair" : "Mode sombre";
  const Icon = isDark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={compact ? label : undefined}
      aria-label={label}
      className="inline-flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
    >
      <Icon className="w-4 h-4 text-blue-600 dark:text-sky-400" />
      {!compact && <span>{label}</span>}
    </button>
  );
}
