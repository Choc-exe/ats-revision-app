"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useProgress } from "@/components/home/useProgress";
import { formatHour, MOCK_EXAM, type MockPaper, type ReviewChapter } from "@/lib/concours-blanc";
import { formatScore } from "@/lib/ds";
import { chapterKey, type DsRecord } from "@/lib/srs-storage";
import { subjectStyle } from "@/lib/subject-style";

export interface PlannedPaper extends MockPaper {
  review: ReviewChapter[];
}

/** Emploi du temps sur ordinateur : une ligne par demi-heure, de 8 h à 18 h. */
const FIRST_HOUR = 8;
const LAST_HOUR = 18;
const line = (hour: number) => (hour - FIRST_HOUR) * 2 + 1;
const rows = { gridTemplateRows: `repeat(${(LAST_HOUR - FIRST_HOUR) * 2}, 1.35rem)` };
const place = (start: number, end: number) => ({ gridRow: `${line(start)} / ${line(end)}` });
/** Un trait toutes les deux heures. */
const HOUR_LINES =
  "md:bg-[repeating-linear-gradient(to_bottom,#e2e8f0_0_1px,transparent_1px_5.4rem)] dark:md:bg-[repeating-linear-gradient(to_bottom,#263244_0_1px,transparent_1px_5.4rem)]";

/** La couleur de la matière, très claire, comme dans un agenda. Fond opaque : il cache les traits des heures. */
const TINT: Partial<Record<string, string>> = {
  mathematiques: "bg-[#f5f3ff] border-[#ddd6fe] dark:bg-[#1f1a3a] dark:border-[#4c3d8f]",
  "physique-chimie": "bg-[#ecfeff] border-[#a5e8f0] dark:bg-[#0c2832] dark:border-[#1d5566]",
  sii: "bg-[#fffbeb] border-[#fde08a] dark:bg-[#2b2213] dark:border-[#6b4e16]",
  "francais-philosophie": "bg-[#fdf2f8] border-[#fbcfe8] dark:bg-[#2c1624] dark:border-[#73305a]",
  anglais: "bg-[#eef2f7] border-[#cbd5e1] dark:bg-[#1e293b] dark:border-[#3b4a61]",
};

/** « questions 3, 4 et 7 », ou « résumé » pour une partie notée d'un bloc. */
function listQuestions(labels: string[]): string {
  const ranks = labels.flatMap((label) => label.match(/^Question (\d+)$/)?.[1] ?? []);
  if (ranks.length === 0) return labels.map((label) => label.replace(/^.*?— /, "").toLowerCase()).join(", ");
  if (ranks.length === 1) return `question ${ranks[0]}`;
  return `questions ${ranks.slice(0, -1).join(", ")} et ${ranks[ranks.length - 1]}`;
}

/**
 * Chapitres des questions ratées, du plus gros gain possible au plus petit. Les points perdus dans une épreuve,
 * multipliés par son coefficient, sont répartis entre ses questions ratées selon le barème.
 */
function chaptersToReview(papers: PlannedPaper[], ds: Record<string, DsRecord>) {
  const chapters = new Map<string, { href: string; title: string; gain: number; where: string[] }>();
  for (const paper of papers) {
    const record = ds[chapterKey(MOCK_EXAM, paper.id)];
    if (!record) continue;
    const missed = paper.review.map(({ questions, ...chapter }) => ({
      ...chapter,
      wrong: questions.filter((question) => record.missed.includes(question.label)),
    }));
    const points = (questions: { points: number }[]) => questions.reduce((sum, question) => sum + question.points, 0);
    const total = points(missed.flatMap(({ wrong }) => wrong));
    for (const { href, title, wrong } of missed) {
      if (wrong.length === 0) continue;
      const chapter = chapters.get(href) ?? { href, title, gain: 0, where: [] };
      chapter.gain += (paper.coefficient * (record.max - record.score) * points(wrong)) / total;
      chapter.where.push(`${paper.title}, ${listQuestions(wrong.map((question) => question.label))}`);
      chapters.set(href, chapter);
    }
  }
  return [...chapters.values()].sort((a, b) => b.gain - a.gain);
}

/** Horaires des cinq épreuves, notes obtenues, moyenne avec les coefficients et chapitres à revoir. */
export default function MockPlanning({ papers }: { papers: PlannedPaper[] }) {
  const { ds } = useProgress();
  const [all, setAll] = useState(false);
  const graded = papers.flatMap((paper) => {
    const record = ds[chapterKey(MOCK_EXAM, paper.id)];
    return record ? [{ coefficient: paper.coefficient, score: record.score }] : [];
  });
  const weights = graded.reduce((sum, item) => sum + item.coefficient, 0);
  const average = weights > 0 ? graded.reduce((sum, item) => sum + item.coefficient * item.score, 0) / weights : null;
  const review = chaptersToReview(papers, ds);
  const shown = all ? review : review.slice(0, 6);

  const card = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5";
  return (
    <>
      <div className={`${card} space-y-5 md:space-y-0 md:grid md:grid-cols-[2.25rem_repeat(3,minmax(0,1fr))] md:gap-x-3`}>
        <div aria-hidden className="hidden md:block">
          <p className="mb-3 text-sm font-extrabold">&nbsp;</p>
          <div className="grid text-xs tabular-nums text-slate-500 dark:text-slate-400" style={rows}>
            {Array.from({ length: (LAST_HOUR - FIRST_HOUR) / 2 }, (_, index) => FIRST_HOUR + 2 * index).map((hour) => (
              <span key={hour} className="-mt-2" style={{ gridRow: line(hour) }}>
                {hour} h
              </span>
            ))}
          </div>
        </div>
        {([1, 2, 3] as const).map((day) => (
          <section key={day} aria-labelledby={`jour-${day}`}>
            <h2 id={`jour-${day}`} className="mb-2 md:mb-3 text-sm font-extrabold text-slate-900 dark:text-white">
              Jour {day}
            </h2>
            <div className={`space-y-2 md:space-y-0 md:grid ${HOUR_LINES}`} style={rows}>
              {papers
                .filter((paper) => paper.day === day)
                .map((paper) => {
                  const record = ds[chapterKey(MOCK_EXAM, paper.id)];
                  return (
                    <Link
                      key={paper.id}
                      href={`/${MOCK_EXAM}/${paper.id}`}
                      style={place(paper.start, paper.end)}
                      className={`flex flex-col gap-0.5 rounded-xl border px-3 py-2.5 hover:border-blue-500 dark:hover:border-sky-400 ${TINT[paper.id]}`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`font-extrabold leading-snug ${subjectStyle(paper.id).text}`}>{paper.title}</span>
                        {record && (
                          <span className="shrink-0 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                            {formatScore(record.score)} / 20
                          </span>
                        )}
                      </span>
                      <span className="text-sm leading-snug text-slate-700 dark:text-slate-300">{paper.about}</span>
                      <span className="mt-auto text-xs text-slate-600 dark:text-slate-400">
                        {formatHour(paper.start)} à {formatHour(paper.end)}, coef. {paper.coefficient}
                      </span>
                    </Link>
                  );
                })}
              {day === 3 && (
                <div
                  style={place(13.5, LAST_HOUR)}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white dark:bg-slate-900 px-3 py-4 text-center"
                >
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Ta moyenne des écrits</p>
                  {average !== null && (
                    <p className="text-4xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {formatScore(Math.round(average * 10) / 10)}
                      <span className="ml-1 text-base font-bold text-slate-600 dark:text-slate-400">/ 20</span>
                    </p>
                  )}
                  <p className="max-w-56 text-xs text-slate-600 dark:text-slate-400">
                    {average === null
                      ? "Note-toi en bas de chaque sujet : elle se calcule ici, avec les coefficients."
                      : `${graded.length} épreuve${graded.length > 1 ? "s" : ""} sur ${papers.length}, avec les coefficients.`}
                  </p>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      {review.length > 0 && (
        <section className={card}>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Chapitres à revoir</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            D&apos;après tes questions ratées. En premier, ceux qui peuvent te rapporter le plus de points.
          </p>
          <ol className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((chapter) => (
              <li key={chapter.href}>
                <Link
                  href={chapter.href}
                  className="block py-2.5 text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400"
                >
                  <span className="block text-sm font-semibold">{chapter.title}</span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">{chapter.where.join(" ; ")}</span>
                </Link>
              </li>
            ))}
          </ol>
          {review.length > shown.length && (
            <button
              type="button"
              onClick={() => setAll(true)}
              className="mt-1 py-2 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              Voir les {review.length - shown.length} autres
            </button>
          )}
        </section>
      )}
    </>
  );
}
