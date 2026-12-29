"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { RotateCcw, Settings2 } from "lucide-react";
import { pointLabel } from "@/lib/english";
import { correctLetter } from "@/lib/qcm";
import QuestionCard, { QuestionCorrection } from "@/components/modules/QuestionCard";
import { formatTime } from "@/components/modules/useCountdown";
import type { Exam, ExamItem } from "./types";

type Status = "right" | "wrong" | "blank";

export function statusOf(exam: Exam, item: ExamItem): Status {
  const answer = exam.answers[item.question.id];
  if (answer === undefined) return "blank";
  return answer === correctLetter(item.question) ? "right" : "wrong";
}

const FILTERS: { id: Status | "all" | "flagged"; label: string }[] = [
  { id: "all", label: "Toutes" },
  { id: "wrong", label: "Fausses" },
  { id: "blank", label: "Sans réponse" },
  { id: "flagged", label: "Marquées" },
];

interface ExamResultProps {
  exam: Exam;
  onRetry: () => void;
  onNew: () => void;
}

export default function ExamResult({ exam, onRetry, onNew }: ExamResultProps) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const total = exam.items.length;
  const count = (status: Status) => exam.items.filter((item) => statusOf(exam, item) === status).length;
  const right = count("right");
  const wrong = count("wrong");
  const points = Math.max(0, right - (exam.settings.negative ? wrong / 3 : 0));
  const mark = ((20 * points) / total).toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });

  const byChapter = useMemo(() => {
    const groups = new Map<string, { title: string; href: string; right: number; total: number }>();
    const oneSubject = exam.items.every((item) => item.subjectId === exam.items[0].subjectId);
    for (const item of exam.items) {
      const { point } = item.question;
      const chapter = `${item.subjectId}/${item.chapterId}`;
      // En anglais, un point de langue en dit plus que le chapitre, et mène à des QCM sur ce point.
      const key = point ?? `${chapter}/${item.chapterTitle}`;
      const name = point ? pointLabel(point) : item.chapterTitle;
      const group = groups.get(key) ?? {
        title: oneSubject ? name : `${item.subjectTitle}, ${name}`,
        href: point ? `/entrainement-anglais?points=${point}` : `/${chapter}/synthese`,
        right: 0,
        total: 0,
      };
      group.total++;
      if (statusOf(exam, item) === "right") group.right++;
      groups.set(key, group);
    }
    return [...groups.values()].sort((a, b) => a.right / a.total - b.right / b.total);
  }, [exam]);

  const shown = exam.items.filter((item) =>
    filter === "all"
      ? true
      : filter === "flagged"
        ? exam.flagged.includes(item.question.id)
        : statusOf(exam, item) === filter
  );
  const seconds = Math.round(((exam.finishedAt ?? Date.now()) - exam.startedAt) / 1000);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="text-center">
          <p className="text-4xl font-extrabold text-slate-900 dark:text-white">{mark} / 20</p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {right} juste{right > 1 ? "s" : ""}, {wrong} fausse{wrong > 1 ? "s" : ""}, {count("blank")} sans réponse, en{" "}
            {formatTime(seconds)}
          </p>
          {exam.settings.negative && (
            <p className="text-sm text-slate-600 dark:text-slate-400">Une erreur retire un tiers de point, comme au concours en anglais.</p>
          )}
        </div>
        <div className="flex h-3 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700" aria-hidden>
          <span className="bg-emerald-600" style={{ width: `${(100 * right) / total}%` }} />
          <span className="bg-red-600" style={{ width: `${(100 * wrong) / total}%` }} />
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Refaire les mêmes questions
          </button>
          <button
            type="button"
            onClick={onNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            <Settings2 className="w-4 h-4" /> Nouveau test
          </button>
        </div>
      </section>

      {byChapter.length > 1 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">Du plus faible au plus fort</h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {byChapter.map((group) => (
              <li key={group.title}>
                <Link href={group.href} className="flex items-center justify-between gap-3 py-2 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600">
                  <span className="min-w-0">{group.title}</span>
                  <span className="font-mono font-bold shrink-0">
                    {group.right} / {group.total}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              filter === item.id
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Aucune question ici.</p>}
      {shown.map((item) => (
        <div key={item.question.id} className="space-y-3">
          <QuestionCard question={item.question} selected={exam.answers[item.question.id] ?? null} revealed folded />
          <QuestionCorrection question={item.question} selected={exam.answers[item.question.id] ?? null} />
        </div>
      ))}
    </div>
  );
}
