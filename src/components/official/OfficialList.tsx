"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { answered, loadCopy, officialKey } from "@/lib/annales-anglais";
import { getDsRecords, PROGRESS_MERGED } from "@/lib/srs-storage";

interface PaperSummary {
  year: number;
  mean: number;
  count: number;
  texts: number;
}

const decimal = (value: number, digits = 1) =>
  value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Une ligne par session, avec la note de l'élève ou sa copie en cours. */
export default function OfficialList({ papers }: { papers: PaperSummary[] }) {
  const [states, setStates] = useState<Record<number, { mark?: number; done?: number }>>({});

  useEffect(() => {
    const read = () => {
      const records = getDsRecords();
      setStates(
        Object.fromEntries(
          papers.map(({ year, count }) => {
            const copy = loadCopy(year, count);
            return [year, { mark: records[officialKey(year)]?.score, done: copy?.finishedAt === null ? answered(copy) : undefined }];
          })
        )
      );
    };
    read();
    window.addEventListener(PROGRESS_MERGED, read);
    return () => window.removeEventListener(PROGRESS_MERGED, read);
  }, [papers]);

  return (
    <ul className="divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {papers.map(({ year, mean, count, texts }) => {
        const { mark, done } = states[year] ?? {};
        return (
          <li key={year}>
            <Link
              href={`/annales/anglais/${year}`}
              className="group flex items-center gap-4 px-4 py-3.5 sm:px-6 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-base font-extrabold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                  Session {year}
                </span>
                <span className="block text-sm text-slate-600 dark:text-slate-400">
                  {count} questions, {texts} textes. Moyenne au concours{"\u00a0"}: {decimal(mean, 2)}
                </span>
              </span>
              {done !== undefined ? (
                <span className="shrink-0 text-right text-sm font-bold text-blue-700 dark:text-sky-300">
                  En cours
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {done} sur {count}
                  </span>
                </span>
              ) : (
                mark !== undefined && (
                  <span className="shrink-0 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {decimal(mark)}
                    <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">ta note</span>
                  </span>
                )
              )}
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
