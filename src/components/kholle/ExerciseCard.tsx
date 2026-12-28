"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { Lightbulb, MessageCircleQuestion } from "lucide-react";
import MathText from "@/components/mdx/MathText";
import { getChapterById } from "@/lib/curriculum";
import { PART_LABELS, type OralExercise, type OralImage, type OralQuestion } from "@/lib/kholles";
import { subjectStyle } from "@/lib/subject-style";
import Answer, { TextField } from "./Answer";
import type { Speech } from "./useSpeech";

const SHARES = [
  { value: 0, label: "0" },
  { value: 0.5, label: "Moitié" },
  { value: 1, label: "Tout" },
];

/** Points d'une question, comme dans les devoirs. */
function Share({ label, value, onChange }: { label: string; value?: number; onChange: (value: number) => void }) {
  return (
    <span className="flex gap-1" role="group" aria-label={`Points pour : ${label}`}>
      {SHARES.map((share) => (
        <button
          key={share.value}
          type="button"
          aria-pressed={value === share.value}
          onClick={() => onChange(share.value)}
          className={`min-w-12 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
            value === share.value
              ? "bg-blue-600 border-blue-600 text-white"
              : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-blue-500"
          }`}
        >
          {share.label}
        </button>
      ))}
    </span>
  );
}

/** Schéma ou document sur fond blanc, lisible aussi en mode sombre. Il tient en entier à l'écran et sur la page imprimée. */
function Figure({ image, large }: { image: OralImage; large?: boolean }) {
  return (
    // Centré par le bloc : à l'impression, « mx-auto » agrandirait l'image à toute la largeur (voir globals.css).
    <div className="mt-4 flex justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        style={{ maxWidth: `min(100%, ${image.width}px)` }}
        className={`h-auto w-auto max-h-[85vh] ${large ? "print:max-h-[15cm]" : "print:max-h-[8cm]"} rounded-xl border border-slate-200 dark:border-slate-700 bg-[#fff] p-2`}
      />
    </div>
  );
}

interface SolutionProps {
  item: OralQuestion;
  answer?: string;
  onAnswer: (value: string) => void;
  lang: string;
  children?: React.ReactNode;
}

/** Corrigé, puis la réponse de l'élève et ses points. */
function Solution({ item, answer = "", onAnswer, lang, children }: SolutionProps) {
  // Une réponse effacée garde son champ : on peut la réécrire.
  const written = useRef(false);
  if (answer) written.current = true;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
      <div className="math-flow p-3 sm:p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
        <MathText text={item.solution} />
        {item.figure && <Figure image={item.figure} />}
      </div>
      {(written.current || children) && (
        <div className="no-print border-t border-slate-200 dark:border-slate-700 px-3 sm:px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Ta réponse</span>
            {children}
          </div>
          {written.current && <TextField label="Ta réponse" lang={lang} value={answer} onChange={onAnswer} placeholder="Ta réponse" className="mt-2 mb-1 text-base sm:text-sm" />}
        </div>
      )}
    </div>
  );
}

/** Réponses pendant le passage, au clavier ou au micro. */
export interface AnsweringProps {
  speech: Speech;
  command: string;
  /** Questions auxquelles l'élève répond en ce moment. */
  keys: string[];
  onNext: (key: string) => void;
}

export interface ExerciseCardProps {
  exercise: OralExercise;
  /** Titre de la carte : « Exercice 1 ». */
  label: string;
  /** « ready » : pas commencé. « search » : préparation. « talk » : au tableau. « correct » : correction. */
  mode: "ready" | "search" | "talk" | "correct";
  hints: string[];
  onHint: (key: string) => void;
  /** Nombre de questions déjà posées par l'examinateur. */
  asked: number;
  onAsk: () => void;
  answers: Record<string, string>;
  onAnswer: (key: string, value: string) => void;
  answering?: AnsweringProps;
  shares: Record<string, number>;
  /** Absent en anglais, où la note porte sur tout l'oral. */
  onShare?: (key: string, value: number) => void;
  /** Bouton à droite du titre. */
  action?: React.ReactNode;
}

/** Identifiant d'une question dans la note : « math-suite-racine:q0 », « math-suite-racine:a1 ». */
export const questionKey = (exerciseId: string, kind: "q" | "a", index: number) => `${exerciseId}:${kind}${index}`;

/** Énoncé d'un exercice, indices, questions de l'examinateur, puis corrigé et points. */
export default function ExerciseCard({ exercise, label, mode, hints, onHint, asked, onAsk, answers, onAnswer, answering, shares, onShare, action }: ExerciseCardProps) {
  const { asks, questions } = exercise;
  const chapter = getChapterById(exercise.subjectId, exercise.chapterId);
  const visible = mode === "correct" ? asks : mode === "talk" ? asks.slice(0, asked) : [];
  const english = exercise.subjectId === "anglais";
  const answerTo = (key: string, name: string) =>
    answering?.keys.includes(key) && (
      <Answer
        id={key}
        label={name}
        value={answers[key] ?? ""}
        onChange={(value) => onAnswer(key, value)}
        speech={answering.speech}
        command={answering.command}
        onNext={answering.keys.at(-1) === key ? undefined : () => answering.onNext(key)}
      />
    );
  const solved = (key: string) => ({ answer: answers[key], onAnswer: (value: string) => onAnswer(key, value), lang: english ? "en" : "fr" });

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4 print:break-inside-avoid print:break-after-avoid">
        <div className="min-w-0">
          <p className={`text-sm font-bold ${subjectStyle(exercise.subjectId).text}`}>
            {label}
            {exercise.part && !english && ` : ${PART_LABELS[exercise.part].toLowerCase()}`}
          </p>
          <h2 className="text-lg font-extrabold leading-snug text-slate-900 dark:text-white">{exercise.title}</h2>
        </div>
        {action}
      </div>

      {exercise.context && (
        <div
          className={`math-flow mt-3 text-base leading-relaxed text-slate-800 dark:text-slate-200 ${
            english ? "rounded-xl bg-slate-100 dark:bg-slate-800/60 px-4 py-3.5 sm:px-5 sm:py-4" : "print:break-inside-avoid print:break-after-avoid"
          }`}
        >
          <MathText text={exercise.context} />
        </div>
      )}
      {exercise.image && <Figure image={exercise.image} large={english} />}

      <ol className="mt-2">
        {questions.map((item, index) => {
          const key = questionKey(exercise.id, "q", index);
          const hinted = hints.includes(key);
          return (
            <li key={key} className="space-y-3 border-t border-slate-200 dark:border-slate-800 py-4 first:border-0 last:pb-0">
              <div className="flex gap-2.5 text-base leading-relaxed text-slate-900 dark:text-white">
                <strong className="shrink-0 tabular-nums">{index + 1}.</strong>
                <div className="math-flow min-w-0 flex-1">
                  <MathText text={item.prompt} />
                </div>
              </div>
              <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2.5 empty:hidden">
                {item.hint && mode !== "ready" && mode !== "correct" && !hinted && (
                  <button
                    type="button"
                    onClick={() => onHint(key)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4" /> Demander un indice
                  </button>
                )}
                {answerTo(key, `question ${index + 1}`)}
              </div>
              {item.hint && (hinted || mode === "correct") && (
                <div className="math-flow flex gap-2 text-sm leading-relaxed text-amber-800 dark:text-amber-200">
                  <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" />
                  <span className="min-w-0">
                    <MathText text={item.hint} />
                  </span>
                </div>
              )}
              {mode === "correct" && (
                <Solution item={item} {...solved(key)}>
                  {onShare && <Share label={`question ${index + 1}`} value={shares[key]} onChange={(value) => onShare(key, value)} />}
                </Solution>
              )}
            </li>
          );
        })}
      </ol>

      {asks.length > 0 && (visible.length > 0 || mode === "talk") && (
        <div className="mt-5 rounded-xl border border-blue-200 dark:border-sky-900 bg-blue-50/60 dark:bg-sky-950/30 p-4">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <MessageCircleQuestion className="w-4 h-4 shrink-0 text-blue-600 dark:text-sky-400" />
            {english ? "Le jury te demande" : "L'examinateur te demande"}
          </h3>
          <ul className="space-y-4 empty:hidden mt-3">
            {visible.map((item, index) => {
              const key = questionKey(exercise.id, "a", index);
              return (
                <li key={key} className={`space-y-2.5 ${mode === "talk" ? "step-in" : ""}`}>
                  <div className="math-flow text-base leading-relaxed text-slate-900 dark:text-white">
                    <MathText text={item.prompt} />
                  </div>
                  <div className="no-print flex flex-wrap items-center gap-x-5 gap-y-2.5 empty:hidden">{answerTo(key, "question du jury")}</div>
                  {mode === "correct" && (
                    <Solution item={item} {...solved(key)}>
                      {onShare && <Share label="question de l'examinateur" value={shares[key]} onChange={(value) => onShare(key, value)} />}
                    </Solution>
                  )}
                </li>
              );
            })}
          </ul>
          {/* Micro ouvert sur une question du jury : le bouton est déjà dans le cadre du texte. */}
          {mode === "talk" && asked < asks.length && !answering?.speech.target?.startsWith(`${exercise.id}:a`) && (
            <button
              type="button"
              onClick={onAsk}
              className="mt-3 inline-flex items-center gap-2 rounded-xl border border-blue-300 dark:border-sky-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-bold text-blue-700 dark:text-sky-300 hover:border-blue-500 dark:hover:border-sky-400 cursor-pointer"
            >
              {asked === 0 ? (english ? "Écouter la première question" : "J'ai fini, pose-moi une question") : "Question suivante"}
            </button>
          )}
        </div>
      )}

      {mode === "correct" && chapter && (
        <Link
          href={`/${exercise.subjectId}/${exercise.chapterId}/synthese`}
          className="no-print mt-5 inline-block text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline"
        >
          Revoir la fiche : {chapter.title}
        </Link>
      )}
    </section>
  );
}
