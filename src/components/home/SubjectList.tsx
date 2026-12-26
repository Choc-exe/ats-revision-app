"use client";

import Link from "next/link";
import { ATS_CURRICULUM, isInProgram } from "@/lib/curriculum";
import { EXAMS } from "@/lib/concours";
import { chapterLevel } from "@/lib/srs-storage";
import { useProgress, type ChapterCount } from "./useProgress";
import { useProfile } from "./useProfile";

const SUBJECT_ACCENTS: Record<
  string,
  { bar: string; badge: string }
> = {
  "physique-chimie": {
    bar: "border-t-blue-600 dark:border-t-sky-400",
    badge: "bg-blue-50 text-blue-700 dark:bg-sky-950/70 dark:text-sky-300",
  },
  mathematiques: {
    bar: "border-t-indigo-600 dark:border-t-indigo-400",
    badge: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300",
  },
  sii: {
    bar: "border-t-amber-500 dark:border-t-amber-400",
    badge: "bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
  },
  informatique: {
    bar: "border-t-emerald-600 dark:border-t-emerald-400",
    badge: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  "francais-philosophie": {
    bar: "border-t-rose-600 dark:border-t-rose-400",
    badge: "bg-rose-50 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300",
  },
  anglais: {
    bar: "border-t-purple-600 dark:border-t-purple-400",
    badge: "bg-purple-50 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300",
  },
};

/** Toutes les matières en grille 3 colonnes équilibrée sur grand écran. */
export default function SubjectList({ chapters }: { chapters: ChapterCount[] }) {
  const { records, results, ds } = useProgress();
  const { session } = useProfile();
  const cardCount = new Map(chapters.map((c) => [`${c.subjectId}/${c.chapterId}`, c.cards]));

  return (
    <section aria-label="Matières" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Programme &amp; progression par matière
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {ATS_CURRICULUM.length} pôles du concours
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        {ATS_CURRICULUM.map((subject) => {
          const exam = EXAMS[subject.id];
          const accent = SUBJECT_ACCENTS[subject.id] ?? {
            bar: "border-t-slate-500",
            badge: "bg-slate-100 text-slate-700",
          };
          const levels = subject.chapters.map((ch) =>
            chapterLevel(
              subject.id,
              ch.id,
              cardCount.get(`${subject.id}/${ch.id}`) ?? 0,
              records,
              results,
              ds
            )
          );
          // La moyenne ne compte que le programme de la session préparée.
          const counted = levels.filter((_, idx) => isInProgram(subject.id, subject.chapters[idx].id, session.year));
          const avgLevel =
            counted.length > 0
              ? Math.round(counted.reduce((a, b) => a + b, 0) / counted.length)
              : 0;

          return (
            <div
              key={subject.id}
              className={`min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 ${accent.bar} p-4 sm:p-5 shadow-xs`}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {subject.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {[exam.written, exam.oral].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${accent.badge}`}
                >
                  {avgLevel} %
                </span>
              </div>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto pr-1 ats-custom-scroll">
                {subject.chapters.map((chapter, idx) => {
                  const level = levels[idx] ?? 0;
                  return (
                    <li key={chapter.id}>
                      <Link
                        href={`/${subject.id}/${chapter.id}/cours`}
                        className="flex items-center gap-2.5 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                      >
                        <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0 w-5">
                          {chapter.number}
                        </span>
                        <span className="min-w-0 flex-1 truncate" title={chapter.title}>
                          {chapter.title}
                        </span>
                        <span
                          className="shrink-0 flex items-center gap-1.5"
                          title="Moyenne : cartes sues, QCM et DS noté"
                        >
                          <span className="hidden sm:block w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <span
                              className="block h-full bg-emerald-600 dark:bg-emerald-500"
                              style={{ width: `${level}%` }}
                            />
                          </span>
                          <span className="w-8 text-right text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {level}%
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
