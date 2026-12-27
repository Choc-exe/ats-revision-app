"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { ATS_CURRICULUM, isInProgram } from "@/lib/curriculum";
import { EXAMS } from "@/lib/concours";
import { chapterLevel } from "@/lib/srs-storage";
import { subjectStyle } from "@/lib/subject-style";
import { useProgress, type ChapterCount } from "./useProgress";
import { useProfile } from "./useProfile";

/** Deux colonnes de même hauteur : 19 chapitres chacune. */
const COLUMNS = [
  ["physique-chimie", "sii", "francais-philosophie"],
  ["mathematiques", "informatique", "anglais"],
];

/** Tout le programme sur deux colonnes, sans titre coupé ni liste à faire défiler. Sur téléphone, chaque matière se déplie. */
export default function SubjectList({ chapters }: { chapters: ChapterCount[] }) {
  const { records, results, ds } = useProgress();
  const { session } = useProfile();
  const [open, setOpen] = useState<string | null>(null);
  const cardCount = new Map(chapters.map((c) => [`${c.subjectId}/${c.chapterId}`, c.cards]));

  return (
    <section aria-label="Matières" className="space-y-3">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Ton programme</h2>
      <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4 md:items-start">
        {COLUMNS.map((column) => (
          <div key={column[0]} className="contents md:block md:space-y-4">
        {ATS_CURRICULUM.filter((subject) => column.includes(subject.id)).map((subject) => {
          const exam = EXAMS[subject.id];
          const style = subjectStyle(subject.id);
          const levels = subject.chapters.map((chapter) =>
            chapterLevel(subject.id, chapter.id, cardCount.get(`${subject.id}/${chapter.id}`) ?? 0, records, results, ds)
          );
          // La moyenne ne compte que le programme de la session préparée.
          const counted = levels.filter((_, index) => isInProgram(subject.id, subject.chapters[index].id, session.year));
          const average = counted.length > 0 ? Math.round(counted.reduce((a, b) => a + b, 0) / counted.length) : 0;
          const isOpen = open === subject.id;
          return (
            <div
              key={subject.id}
              // Sur téléphone, les matières reprennent l'ordre du menu.
              style={{ order: ATS_CURRICULUM.indexOf(subject) }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5"
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : subject.id)}
                aria-expanded={isOpen}
                className="w-full text-left md:pointer-events-none cursor-pointer"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className={`text-lg font-extrabold leading-snug ${style.text}`}>{subject.shortTitle}</span>
                  <span className="shrink-0 inline-flex items-center gap-1.5 text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {average}&nbsp;%
                    <ChevronDown className={`md:hidden w-4 h-4 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </span>
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">
                  {[exam.written, exam.oral].filter(Boolean).join(", ").replace("Oral", "oral")}
                </span>
                {/* Sur téléphone : une case par chapitre, remplie selon son niveau. */}
                <span aria-hidden className={`mt-3 flex gap-1 md:hidden ${isOpen ? "hidden" : ""}`}>
                  {levels.map((level, index) => (
                    <span key={index} className="flex-1 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <span className={`block h-full ${style.bar}`} style={{ width: `${level}%` }} />
                    </span>
                  ))}
                </span>
              </button>

              <ul className={`mt-2 divide-y divide-slate-100 dark:divide-slate-800 md:block ${isOpen ? "" : "hidden"}`}>
                {subject.chapters.map((chapter, index) => (
                  <li key={chapter.id}>
                    <Link
                      href={`/${subject.id}/${chapter.id}/cours`}
                      className="flex items-center gap-3 py-2.5 md:py-2 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400"
                    >
                      <span className="shrink-0 w-4 text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                        {Number(chapter.number)}
                      </span>
                      <span className="min-w-0 flex-1 leading-snug">{chapter.title}</span>
                      <span className="shrink-0 flex items-center gap-2" title="Moyenne : cartes sues, QCM et devoir noté">
                        <span className="w-14 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <span className={`block h-full ${style.bar}`} style={{ width: `${levels[index]}%` }} />
                        </span>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                          {levels[index] > 0 ? <>{levels[index]}&nbsp;%</> : <span className="sr-only">pas commencé</span>}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
          </div>
        ))}
      </div>
    </section>
  );
}
