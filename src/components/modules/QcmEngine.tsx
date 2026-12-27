"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, RotateCcw, Shuffle, XCircle } from "lucide-react";
import type { QcmQuestion, QcmSource } from "@/types/pedagogy";
import { correctLetter, prepareQuestion } from "@/lib/qcm";
import { drawForChapter } from "@/lib/dynamic-qcm";
import { orderQuestions } from "@/lib/priority";
import { shuffleArray } from "@/lib/text";
import { recordQcmMistake, recordQcmSuccess, saveChapterResult } from "@/lib/srs-storage";
import MathText from "@/components/mdx/MathText";
import ActionBar, { Key } from "./ActionBar";
import QuestionCard, { QuestionCorrection, showCorrection, useQuestionShortcuts } from "./QuestionCard";

interface QcmEngineProps {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  questions: QcmSource[];
}

interface Session {
  questions: QcmQuestion[];
  answers: Record<string, string>;
  index: number;
  finished: boolean;
}

const RANDOM_QUESTIONS = 3;
/** Une grande banque est vue par séries : jamais vues, puis ratées, puis justes. */
const SERIES = 15;

export default function QcmEngine({ subjectId, subjectTitle, chapterId, chapterTitle, questions }: QcmEngineProps) {
  const [session, setSession] = useState<Session | null>(null);
  const storageKey = `ats-qcm-session:${subjectId}/${chapterId}`;

  const newSession = useCallback(
    (only?: QcmSource[], wanted?: string): Session => ({
      questions: shuffleArray(
        only ?? [
          // La question demandée par la recherche fait toujours partie de la série.
          ...orderQuestions(questions)
            .sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted))
            .slice(0, SERIES),
          ...drawForChapter(subjectId, chapterId, RANDOM_QUESTIONS),
        ]
      ).map(prepareQuestion),
      answers: {},
      index: 0,
      finished: false,
    }),
    [questions, subjectId, chapterId]
  );

  // Au premier affichage : reprend la série en cours, ou ouvre la question demandée par la recherche.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("question");
    let start: Session | null = null;
    if (!wanted) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Session | null;
        if (saved?.questions?.length && !saved.finished) start = saved;
      } catch {
        // Session illisible : on repart de zéro.
      }
    }
    start ??= newSession(undefined, wanted ?? undefined);
    if (wanted) {
      start.questions.sort((a, b) => Number(b.id === wanted) - Number(a.id === wanted));
    }
    setSession(start);
  }, [newSession, storageKey]);

  useEffect(() => {
    if (!session) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(session));
    } catch {
      // Pas de reprise possible : sans conséquence.
    }
  }, [session, storageKey]);

  const current = session && !session.finished ? session.questions[session.index] : undefined;
  const selected = current ? session!.answers[current.id] ?? null : null;

  const select = useCallback(
    (letter: string) => {
      if (!current || selected) return;
      if (letter === correctLetter(current)) recordQcmSuccess(current.id);
      else recordQcmMistake({ subjectId, subjectTitle, chapterId, chapterTitle, question: current.source });
      setSession((s) => s && { ...s, answers: { ...s.answers, [current.id]: letter } });
      setTimeout(showCorrection);
    },
    [current, selected, subjectId, subjectTitle, chapterId, chapterTitle]
  );

  const next = useCallback(() => {
    if (!session) return;
    if (session.index < session.questions.length - 1) {
      setSession({ ...session, index: session.index + 1 });
      window.scrollTo({ top: 0 });
      return;
    }
    const right = session.questions.filter((q) => session.answers[q.id] === correctLetter(q)).length;
    saveChapterResult(subjectId, chapterId, right / session.questions.length);
    setSession({ ...session, finished: true });
    window.scrollTo({ top: 0 });
  }, [session, subjectId, chapterId]);

  useQuestionShortcuts({ question: current, revealed: Boolean(selected), onSelect: select, onNext: next });

  if (!session) {
    return <p className="py-16 text-center text-sm text-slate-500">Préparation des questions…</p>;
  }

  const total = session.questions.length;
  const rightCount = session.questions.filter((q) => session.answers[q.id] === correctLetter(q)).length;

  if (session.finished) {
    const wrong = session.questions.filter((q) => session.answers[q.id] !== correctLetter(q));
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Résultat</h2>
          <p className="text-4xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {rightCount} / {total}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {wrong.length === 0
              ? "Tout est juste."
              : `${wrong.length} question${wrong.length > 1 ? "s" : ""} à revoir, ajoutée${wrong.length > 1 ? "s" : ""} au carnet d'erreurs.`}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {wrong.length > 0 && (
            <button
              type="button"
              onClick={() => setSession(newSession(wrong.map((q) => q.source)))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Refaire mes erreurs
            </button>
          )}
          <button
            type="button"
            onClick={() => setSession(newSession())}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:border-blue-500 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" /> Nouvelle série
          </button>
          <Link
            href={`/${subjectId}/${chapterId}/synthese`}
            className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm hover:border-blue-500"
          >
            Revoir la fiche
          </Link>
        </div>
        <ul className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
          {session.questions.map((q, index) => {
            const ok = session.answers[q.id] === correctLetter(q);
            return (
              <li key={q.id}>
                {/* Chaque question se rouvre : on relit le corrigé sans refaire la série. */}
                <details className="group rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <summary className="math-flow flex items-start gap-3 p-3 text-sm text-slate-700 dark:text-slate-200 cursor-pointer list-none">
                    {ok ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-label="Juste" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600 shrink-0" aria-label="Faux" />
                    )}
                    <span className="min-w-0 flex-1">
                      <strong>{index + 1}.</strong> <MathText text={q.question} />
                    </span>
                    <ChevronDown className="w-4 h-4 mt-0.5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="p-3 pt-0 space-y-3">
                    <p className="math-flow rounded-lg border border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/50 px-3 py-2 text-sm text-emerald-950 dark:text-emerald-200">
                      <MathText text={q.options.find((option) => option.isCorrect)?.text} />
                    </p>
                    <QuestionCorrection question={q} selected={session.answers[q.id] ?? null} />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const answered = Object.keys(session.answers).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-400">
        <span>
          Question <strong className="text-slate-900 dark:text-white">{session.index + 1}</strong> sur {total}
        </span>
        <span>
          Score : <strong className="text-slate-900 dark:text-white">{rightCount}</strong> / {answered}
        </span>
        <button
          type="button"
          onClick={() => setSession(newSession())}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5" /> Nouvelle série
        </button>
      </div>
      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
        <div className="bg-blue-600 dark:bg-sky-400 h-full" style={{ width: `${((session.index + 1) / total) * 100}%` }} />
      </div>

      <QuestionCard question={current!} selected={selected} onSelect={select} revealed={Boolean(selected)} />

      {selected ? (
        <>
          <QuestionCorrection question={current!} selected={selected} />
          <ActionBar hint={<><Key>Entrée</Key> pour continuer</>}>
            <button
              type="button"
              onClick={next}
              className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm cursor-pointer"
            >
              {session.index < total - 1 ? "Question suivante" : "Voir le résultat"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </ActionBar>
        </>
      ) : (
        <p className="hidden lg:block text-xs text-slate-500 dark:text-slate-400">
          Au clavier : <Key>1</Key> à <Key>{current!.options.length}</Key> pour répondre, puis <Key>Entrée</Key>.
        </p>
      )}
    </div>
  );
}
