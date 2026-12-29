"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, FileCheck2 } from "lucide-react";
import { solvedHref, solvedKey } from "@/lib/annales-corrigees";
import { getDsRecords, PROGRESS_MERGED } from "@/lib/srs-storage";

interface SolvedLinkProps {
  subjectId: string;
  subjectTitle: string;
  year: number;
  title: string;
}

/** Lien vers un vrai sujet corrigé, avec la note de l'élève s'il l'a fait. */
export default function SolvedLink({ subjectId, subjectTitle, year, title }: SolvedLinkProps) {
  const [mark, setMark] = useState<number>();
  useEffect(() => {
    const read = () => setMark(getDsRecords()[solvedKey(subjectId, year)]?.score);
    read();
    window.addEventListener(PROGRESS_MERGED, read);
    return () => window.removeEventListener(PROGRESS_MERGED, read);
  }, [subjectId, year]);
  return (
    <Link
      href={solvedHref(subjectId, year)}
      className="group flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 sm:px-6 hover:border-blue-500 dark:hover:border-sky-400"
    >
      <FileCheck2 className="h-5 w-5 shrink-0 text-blue-600 dark:text-sky-400" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
          {subjectTitle} {year}
        </span>
        <span className="block text-xs text-slate-600 dark:text-slate-400">{title}. Corrigé et avis du jury, question par question</span>
      </span>
      {mark !== undefined && (
        <span className="shrink-0 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-white">
          {mark.toLocaleString("fr-FR", { minimumFractionDigits: 1 })}
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">ta note</span>
        </span>
      )}
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </Link>
  );
}
