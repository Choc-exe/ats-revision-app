"use client";

import Link from "next/link";
import { formatDuration, formatScore } from "@/lib/ds";
import { chapterKey } from "@/lib/srs-storage";
import { useProgress } from "./useProgress";

interface HomeworkListProps {
  subjects: {
    id: string;
    title: string;
    items: { chapterId: string; number: string; chapter: string; topic: string; minutes: number }[];
  }[];
}

/** Tous les devoirs du site, avec la note déjà obtenue. */
export default function HomeworkList({ subjects }: HomeworkListProps) {
  const { ds } = useProgress();
  return (
    <>
      {subjects.map((subject) => {
        const done = subject.items.filter((item) => ds[chapterKey(subject.id, item.chapterId)]).length;
        return (
          <section
            key={subject.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{subject.title}</h2>
              <span className="shrink-0 text-xs text-slate-600 dark:text-slate-400">
                {done} / {subject.items.length} faits
              </span>
            </div>
            <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">
              {subject.items.map((item) => {
                const record = ds[chapterKey(subject.id, item.chapterId)];
                return (
                  <li key={item.chapterId}>
                    <Link
                      href={`/${subject.id}/${item.chapterId}/ds`}
                      className="flex items-center gap-3 py-2.5 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400"
                    >
                      <span className="shrink-0 font-mono text-xs font-bold text-slate-500 dark:text-slate-400">{item.number}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{item.chapter}</span>
                        <span className="block text-xs text-slate-600 dark:text-slate-400">{item.topic}</span>
                      </span>
                      <span className="shrink-0 text-right text-xs">
                        <span className="block text-slate-600 dark:text-slate-400">{formatDuration(item.minutes)}</span>
                        {record && (
                          <span className="block font-bold text-emerald-700 dark:text-emerald-400">
                            {formatScore(record.score)} / 20
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
