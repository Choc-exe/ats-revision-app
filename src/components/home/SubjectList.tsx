"use client";

import Link from "next/link";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { EXAMS } from "@/lib/concours";
import { chapterLevel } from "@/lib/srs-storage";
import { useProgress, type ChapterCount } from "./useProgress";

/** Toutes les matières, avec le niveau atteint dans chaque chapitre. */
export default function SubjectList({ chapters }: { chapters: ChapterCount[] }) {
  const { records, results, ds } = useProgress();
  const cardCount = new Map(chapters.map((c) => [`${c.subjectId}/${c.chapterId}`, c.cards]));

  return (
    <section aria-label="Matières" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {ATS_CURRICULUM.map((subject) => {
        const exam = EXAMS[subject.id];
        return (
          <div
            key={subject.id}
            className="min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5"
          >
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{subject.title}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
              {[exam.written, exam.oral].filter(Boolean).join(" · ")}
            </p>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {subject.chapters.map((chapter) => {
                const level = chapterLevel(
                  subject.id,
                  chapter.id,
                  cardCount.get(`${subject.id}/${chapter.id}`) ?? 0,
                  records,
                  results,
                  ds
                );
                return (
                  <li key={chapter.id}>
                    <Link
                      href={`/${subject.id}/${chapter.id}/cours`}
                      className="flex items-center gap-3 py-2.5 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400"
                    >
                      <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {chapter.number}
                      </span>
                      <span className="min-w-0 flex-1">{chapter.title}</span>
                      <span className="shrink-0 flex items-center gap-2" title="Moyenne : cartes sues, QCM et DS noté">
                        <span className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <span className="block h-full bg-emerald-600" style={{ width: `${level}%` }} />
                        </span>
                        <span className="w-9 text-right text-xs font-mono text-slate-500 dark:text-slate-400">
                          {level} %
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
    </section>
  );
}
