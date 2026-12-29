"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Flame, XCircle } from "lucide-react";
import type { QcmQuestion, QcmSource } from "@/types/pedagogy";
import { correctLetter } from "@/lib/qcm";
import { isDynamic } from "@/lib/dynamic-qcm";
import { officialList } from "@/lib/annales-anglais";
import MathText from "@/components/mdx/MathText";
import ReadingText from "@/components/modules/ReadingText";

/** Difficulté en trois barres : le vert et le rouge restent réservés aux réponses justes et fausses. */
const DIFFICULTY_LEVEL: Record<string, number> = {
  "Application directe": 1,
  Calculatoire: 2,
  Intermédiaire: 2,
  "Type Concours": 3,
};

function Difficulty({ name }: { name: string }) {
  const level = DIFFICULTY_LEVEL[name] ?? 1;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
      <span aria-hidden className="flex items-end gap-0.5">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            style={{ height: 4 + step * 3 }}
            className={`w-1 rounded-full ${step <= level ? "bg-slate-700 dark:bg-slate-200" : "bg-slate-300 dark:bg-slate-600"}`}
          />
        ))}
      </span>
      {name === "Type Concours" ? "Type concours" : name}
    </span>
  );
}

interface QuestionCardProps {
  question: QcmQuestion;
  /** Lettre choisie, ou null si la question n'a pas encore de réponse. */
  selected: string | null;
  onSelect?: (letter: string) => void;
  /** Montre les bonnes et mauvaises réponses. */
  revealed: boolean;
  /** Texte replié : dans un bilan, le même article revient à chaque question. */
  folded?: boolean;
}

/** Énoncé et choix d'une question de QCM. Sur un grand écran, un texte à lire se place à côté de sa question. */
export default function QuestionCard({ question, selected, onSelect, revealed, folded = false }: QuestionCardProps) {
  const { context } = question;
  const beside = context !== undefined && !folded;
  return (
    <div
      data-reading={beside || undefined}
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 md:p-8 ${
        beside ? "space-y-5 xl:grid xl:grid-cols-2 xl:items-start xl:gap-8 xl:space-y-0" : ""
      }`}
    >
      {beside && (
        <ReadingText
          context={context}
          question={question.question}
          className="xl:sticky xl:top-16 xl:max-h-[calc(100dvh-9rem)] xl:overflow-y-auto"
        />
      )}
      <div data-question className="min-w-0 space-y-5 scroll-mt-28 lg:scroll-mt-14">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Difficulty name={question.difficulty} />
          {isDynamic(question.id) && (
            <span className="text-xs text-slate-500 dark:text-slate-400">Valeurs aléatoires</span>
          )}
        </div>

        {context && folded && <ReadingText context={context} question={question.question} folded />}

        <div className="math-flow text-base md:text-lg font-semibold text-slate-900 dark:text-white leading-relaxed">
          <MathText text={question.question} />
        </div>

        {question.image && (
          // Fond blanc aussi en mode sombre : les graphiques sont dessinés pour un fond clair.
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 sm:p-3" style={{ backgroundColor: "#fff" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={question.image.src}
              alt={question.image.alt}
              width={question.image.width}
              height={question.image.height}
              className="mx-auto h-auto w-full max-w-md"
            />
          </div>
        )}

        <div data-choices className="space-y-3 scroll-mt-20 lg:scroll-mt-4">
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
    </div>
  );
}

/** Explication de la réponse. */
export function QuestionCorrection({ question, selected }: { question: QcmQuestion; selected: string | null }) {
  const letter = correctLetter(question);
  return (
    <div data-correction className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 md:p-8 space-y-5">
      {/* Les couleurs du QCM montrent déjà la bonne réponse : ce texte ne sert qu'aux lecteurs d'écran. */}
      <p role="status" className="sr-only">
        {selected === letter ? "Bonne réponse." : `Mauvaise réponse. La bonne réponse est ${letter}.`}
      </p>
      <ul className="math-flow space-y-2.5 text-sm md:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
        {question.steps.map((step, index) => (
          <li key={index}>
            <MathText text={step} />
          </li>
        ))}
      </ul>

      {question.keyFormula && (
        <div className="rounded-r-xl border-l-4 border-red-600 bg-red-50/80 dark:bg-red-950/30 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400 mb-1">
            <Flame className="w-4 h-4" /> À retenir
          </p>
          <div className="text-sm text-slate-900 dark:text-white">
            <MathText text={question.keyFormula} displayMode />
          </div>
        </div>
      )}

      {question.trap && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="math-flow min-w-0 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong className="text-amber-800 block mb-0.5">Piège classique</strong>
            <MathText text={question.trap} />
          </div>
        </div>
      )}

      {question.official && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Même point au concours : {officialList(question.official)}.</p>
      )}
    </div>
  );
}

/**
 * Après une réponse : si le corrigé est hors de l'écran (téléphone, énoncé avec graphique), remonte les choix en haut
 * de la page. La bonne réponse et le début du corrigé se lisent alors ensemble.
 */
export function showCorrection() {
  requestAnimationFrame(() => {
    const correction = document.querySelector("[data-correction]");
    if (!correction || correction.getBoundingClientRect().top < window.innerHeight - 220) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector("[data-choices]")?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  });
}

/**
 * Au changement de question, la page remonte. Si le texte à lire est toujours le même et se trouve au-dessus de la question
 * (téléphone), elle s'arrête à la question : le texte est juste au-dessus pour qui veut le relire.
 */
export function showNext(from?: QcmQuestion | QcmSource, to?: QcmQuestion | QcmSource) {
  requestAnimationFrame(() => {
    const sameText = from?.context !== undefined && from.context.title === to?.context?.title;
    const beside = window.matchMedia("(min-width: 1280px)").matches;
    const question = sameText && !beside ? document.querySelector("[data-question]") : null;
    if (question) question.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  });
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
