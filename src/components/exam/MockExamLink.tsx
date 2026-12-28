import React from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { MOCK_EXAM } from "@/lib/concours-blanc";

/** Lien vers le concours blanc, sur les pages des devoirs et des annales. */
export default function MockExamLink() {
  return (
    <Link
      href={`/${MOCK_EXAM}`}
      className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:px-5 hover:border-blue-500 dark:hover:border-sky-400"
    >
      <CalendarDays className="w-6 h-6 shrink-0 text-blue-600 dark:text-sky-400" />
      <span className="min-w-0">
        <span className="block text-base font-extrabold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
          Concours blanc
        </span>
        <span className="block text-sm text-slate-600 dark:text-slate-400">
          Cinq sujets nouveaux sur trois jours, avec corrigés, barème et moyenne
        </span>
      </span>
    </Link>
  );
}
