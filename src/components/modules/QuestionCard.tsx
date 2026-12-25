"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Flame, ListChecks, XCircle } from "lucide-react";
import type { QcmQuestion } from "@/types/pedagogy";
import { correctLetter } from "@/lib/qcm";
import { isDynamic } from "@/lib/dynamic-qcm";
import { questionPrompt } from "@/lib/tutor";
import MathText from "@/components/mdx/MathText";
import AiLinks from "@/components/pedagogy/AiLinks";

const DIFFICULTY_STYLE: Record<string, string> = {
  "Application directe":
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  Calculatoire:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  Intermédiaire:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  "Type Concours":
    "bg-red-50 text-red-600 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
};

interface QuestionCardProps {
  question: QcmQuestion;
  /** Lettre choisie, ou null si la question n'a pas encore de réponse. */
  selected: string | null;
  onSelect?: (letter: string) => void;
  /** Montre les bonnes et mauvaises réponses. */
  revealed: boolean;
}

/** Énoncé et choix d'une question de QCM. */
export default function QuestionCard({ question, selected, onSelect, revealed }: QuestionCardProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 md:p-8 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border ${DIFFICULTY_STYLE[question.difficulty] ?? ""}`}
        >
          {question.difficulty}
        </span>
        {isDynamic(question.id) && (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-sky-950/70 dark:text-sky-300 border border-blue-200 dark:border-sky-800">
            Valeurs aléatoires
          </span>
        )}
      </div>

      {question.context && (
        <details
          open
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-800 dark:text-slate-200 leading-relaxed"
        >
          <summary className="font-bold cursor-pointer">{question.context.title}</summary>
          {question.context.text.split("\n\n").map((paragraph, index) => (
            <p key={index} lang="en" className="mt-3">
              {paragraph}
            </p>
          ))}
        </details>
      )}

      <div className="math-flow text-base md:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed">
        <MathText text={question.question} />
      </div>

      <div className="space-y-3">
        {question.options.map((option) => {
          const isSelected = selected === option.letter;
          let style =
            "border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100";
          let badge =
            "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200";
          if (revealed && option.isCorrect) {
            style =
              "border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200 font-semibold";
            badge = "bg-emerald-600 text-white";
          } else if (revealed && isSelected) {
            style = "border-red-500 bg-red-50/90 dark:bg-red-950/50 text-red-950 dark:text-red-200";
            badge = "bg-red-600 text-white";
          } else if (isSelected) {
            style = "border-blue-500 bg-blue-50 dark:bg-sky-950/50 text-slate-900 dark:text-white";
            badge = "bg-blue-600 text-white";
          }
          return (
            <button
              key={option.letter}
              type="button"
              onClick={() => onSelect?.(option.letter)}
              disabled={revealed || !onSelect}
              aria-pressed={isSelected}
              className={`w-full flex items-center gap-3 p-3 sm:p-4 rounded-xl border text-left transition-colors ${style} ${
                revealed || !onSelect ? "cursor-default" : "cursor-pointer hover:border-blue-400"
              }`}
            >
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${badge}`}
              >
                {option.letter}
              </span>
              <span className="math-flow min-w-0 flex-1 text-sm md:text-base">
                <MathText text={option.text} />
              </span>
              {revealed && option.isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
              {revealed && isSelected && !option.isCorrect && <XCircle className="w-5 h-5 text-red-600 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Corrigé détaillé d'une question. */
export function QuestionCorrection({ question, selected }: { question: QcmQuestion; selected: string | null }) {
  const letter = correctLetter(question);
  const isRight = selected === letter;
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 md:p-8 shadow-sm space-y-5">
      <p
        className={`flex items-center gap-2 font-bold text-base ${
          isRight ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
        }`}
      >
        {isRight ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0" />}
        {isRight ? "Bonne réponse" : `${selected ? "Mauvaise réponse" : "Sans réponse"} : il fallait choisir ${letter}`}
      </p>

      <div className="space-y-2">
        <h4 className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
          <ListChecks className="w-4 h-4" /> Corrigé
        </h4>
        <ul className="math-flow space-y-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
          {question.steps.map((step, index) => (
            <li key={index}>
              <MathText text={step} />
            </li>
          ))}
        </ul>
      </div>

      {question.keyFormula && (
        <div className="rounded-r-xl border-l-4 border-red-600 bg-red-50/80 dark:bg-red-950/30 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400 mb-1">
            <Flame className="w-4 h-4" /> À retenir
          </p>
          <div className="text-sm text-slate-900 dark:text-white">
            <MathText text={question.keyFormula} displayMode />
          </div>
        </div>
      )}

      {question.trap && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="math-flow min-w-0 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong className="text-red-600 dark:text-red-400 block mb-0.5">Piège classique</strong>
            <MathText text={question.trap} />
          </div>
        </div>
      )}

      {!isRight && (
        <details className="no-print rounded-xl border border-slate-200 dark:border-slate-700 p-4">
          <summary className="text-sm font-bold text-blue-700 dark:text-sky-300 cursor-pointer">
            Je ne comprends pas : demander à une IA
          </summary>
          <div className="mt-3">
            <AiLinks prompt={questionPrompt(question, selected)} />
          </div>
        </details>
      )}
    </div>
  );
}

/** Vrai si la frappe s'adresse à un champ, à un raccourci du navigateur ou à un bouton. */
export function ignoreShortcut(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  return (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    Boolean(target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]"))
  );
}

/** Raccourcis : 1 à 4 ou A à D pour répondre, Entrée ou flèche droite pour continuer. */
export function useQuestionShortcuts(options: {
  question: QcmQuestion | undefined;
  revealed: boolean;
  onSelect: (letter: string) => void;
  onNext: () => void;
  /** Dans un test, on peut avancer et reculer sans avoir répondu. */
  onPrevious?: () => void;
}) {
  const { question, revealed, onSelect, onNext, onPrevious } = options;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!question || ignoreShortcut(event)) return;
      const key = event.key.toUpperCase();
      const index = "1234".includes(key) ? "1234".indexOf(key) : "ABCD".indexOf(key);
      if (!revealed && key.length === 1 && index >= 0 && question.options[index]) {
        onSelect(question.options[index].letter);
      } else if ((revealed || onPrevious) && (event.key === "Enter" || event.key === "ArrowRight")) {
        event.preventDefault();
        onNext();
      } else if (onPrevious && event.key === "ArrowLeft") {
        onPrevious();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [question, revealed, onSelect, onNext, onPrevious]);
}
