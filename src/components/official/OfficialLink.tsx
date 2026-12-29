import React from "react";
import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";

/** Lien vers les vrais sujets d'anglais, sur les pages des annales, de l'anglais et du test chronométré. */
export default function OfficialLink() {
  return (
    <Link
      href="/annales/anglais"
      className="group flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 sm:px-6 hover:border-blue-500 dark:hover:border-sky-400"
    >
      <ListChecks className="h-5 w-5 shrink-0 text-blue-600 dark:text-sky-400" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
          Vrais sujets d&apos;anglais, 2022 à 2026
        </span>
        <span className="block text-xs text-slate-600 dark:text-slate-400">
          Coche tes réponses ici, puis lis le corrigé, question par question
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </Link>
  );
}
