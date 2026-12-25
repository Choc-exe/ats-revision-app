"use client";

import React, { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight, Flag, Timer } from "lucide-react";
import QuestionCard, { QuestionCorrection, useQuestionShortcuts } from "@/components/modules/QuestionCard";
import { formatTime } from "@/components/modules/useCountdown";
import type { Exam } from "./types";

interface ExamRunProps {
  exam: Exam;
  /** Secondes restantes, ou null sans limite de temps. */
  remaining: number | null;
  onChange: (exam: Exam) => void;
  onFinish: () => void;
}

export default function ExamRun({ exam, remaining, onChange, onFinish }: ExamRunProps) {
  const [confirming, setConfirming] = useState(false);
  const { items, answers, flagged, index, settings } = exam;
  const { question } = items[index];
  const selected = answers[question.id] ?? null;
  const revealed = settings.immediate && selected !== null;
  const unanswered = items.length - Object.keys(answers).length;

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= items.length) return;
      onChange({ ...exam, index: next });
      window.scrollTo({ top: 0 });
    },
    [exam, items.length, onChange]
  );
  const select = useCallback(
    (letter: string) => {
      if (revealed) return;
      const next = { ...answers };
      // Un second appui sur le même choix efface la réponse.
      if (!settings.immediate && next[question.id] === letter) delete next[question.id];
      else next[question.id] = letter;
      onChange({ ...exam, answers: next });
    },
    [answers, exam, onChange, question.id, revealed, settings.immediate]
  );
  useQuestionShortcuts({ question, revealed, onSelect: select, onNext: () => goTo(index + 1), onPrevious: () => goTo(index - 1) });

  const isFlagged = flagged.includes(question.id);
  const outline =
    "inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 disabled:opacity-40 cursor-pointer";

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="sticky top-14 lg:top-0 z-20 -mx-3 px-3 sm:mx-0 sm:px-0 py-2 bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-between gap-3 text-sm">
        <span className="text-slate-600 dark:text-slate-400">
          Question <strong className="text-slate-900 dark:text-white">{index + 1}</strong> sur {items.length}
        </span>
        {remaining !== null && (
          <span
            role="timer"
            className={`inline-flex items-center gap-1.5 font-mono text-base font-bold ${
              remaining < 60 ? "text-red-600" : "text-slate-900 dark:text-white"
            }`}
          >
            <Timer className="w-4 h-4" /> {formatTime(remaining)}
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {items[index].subjectTitle} · {items[index].chapterTitle}
      </p>
      <QuestionCard question={question} selected={selected} onSelect={select} revealed={revealed} />
      {revealed && <QuestionCorrection question={question} selected={selected} />}

      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} className={outline}>
          <ChevronLeft className="w-4 h-4" /> <span className="hidden sm:inline">Précédente</span>
        </button>
        <button
          type="button"
          aria-pressed={isFlagged}
          onClick={() =>
            onChange({
              ...exam,
              flagged: isFlagged ? flagged.filter((id) => id !== question.id) : [...flagged, question.id],
            })
          }
          className={`${outline} ${isFlagged ? "border-amber-500 text-amber-700 dark:text-amber-300" : ""}`}
        >
          <Flag className="w-4 h-4" /> {isFlagged ? "À revoir" : "Marquer"}
        </button>
        <button type="button" onClick={() => goTo(index + 1)} disabled={index === items.length - 1} className={outline}>
          <span className="hidden sm:inline">Suivante</span> <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Toutes les questions" className="flex flex-wrap gap-1.5">
        {items.map((item, i) => {
          const done = answers[item.question.id] !== undefined;
          const marked = flagged.includes(item.question.id);
          return (
            <button
              key={item.question.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Question ${i + 1}${done ? ", répondue" : ""}${marked ? ", marquée" : ""}`}
              className={`w-9 h-9 rounded-lg text-xs font-bold border cursor-pointer ${
                i === index ? "ring-2 ring-blue-500" : ""
              } ${
                marked
                  ? "bg-amber-100 border-amber-400 text-amber-900"
                  : done
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>

      {confirming ? (
        <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 text-sm">
          <p className="font-semibold text-slate-900 dark:text-white">
            {unanswered > 0
              ? `Il reste ${unanswered} question${unanswered > 1 ? "s" : ""} sans réponse. Terminer quand même ?`
              : "Terminer et voir le résultat ?"}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onFinish} className="px-4 py-2.5 rounded-xl font-bold bg-blue-600 text-white cursor-pointer">
              Terminer
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={outline}>
              Continuer le test
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full px-5 py-3 rounded-xl text-sm font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
        >
          Terminer le test
        </button>
      )}
    </div>
  );
}
