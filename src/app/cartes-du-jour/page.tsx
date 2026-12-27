"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Play,
  Trash2,
} from "lucide-react";
import type { FlashcardItem, QcmBankItem, QcmQuestion } from "@/types/pedagogy";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { correctLetter, prepareQuestion } from "@/lib/qcm";
import {
  isDue,
  recordQcmMistake,
  recordQcmSuccess,
  refreshMistake,
  removeMistake,
  SUCCESSES_TO_CLEAR,
  type MistakeRecord,
} from "@/lib/srs-storage";
import { useProgress } from "@/components/home/useProgress";
import MathText from "@/components/mdx/MathText";
import FlashcardDeck from "@/components/modules/FlashcardDeck";
import QuestionCard, {
  QuestionCorrection,
  useQuestionShortcuts,
} from "@/components/modules/QuestionCard";
import ProgressBackup from "@/components/modules/ProgressBackup";

function chapterName(record: { subjectId: string; chapterId: string }): string {
  const chapter = getChapterById(record.subjectId, record.chapterId);
  const subject = getSubjectById(record.subjectId)?.shortTitle ?? record.subjectId;
  return chapter ? `${subject}, ${chapter.number}. ${chapter.title}` : subject;
}

interface RedoItem {
  record: MistakeRecord;
  question: QcmQuestion;
}

/** Repose les questions ratées, une par une, sans montrer la réponse. */
function RedoMistakes({
  items,
  onQuit,
}: {
  items: RedoItem[];
  onQuit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [cleared, setCleared] = useState(0);
  const [right, setRight] = useState(0);
  const current = items[index];

  const select = (letter: string) => {
    if (!current || selected) return;
    setSelected(letter);
    if (letter === correctLetter(current.question)) {
      setRight((n) => n + 1);
      if (recordQcmSuccess(current.record.questionId) === "removed") {
        setCleared((n) => n + 1);
      }
    } else {
      recordQcmMistake({ ...current.record, question: current.question.source });
    }
  };

  const next = () => {
    setSelected(null);
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  };

  useQuestionShortcuts({
    question: current?.question,
    revealed: selected !== null,
    onSelect: select,
    onNext: next,
  });

  if (!current) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        <p className="text-lg font-bold text-slate-900 dark:text-white">
          {right} bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""} sur{" "}
          {items.length}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {cleared > 0
            ? `${cleared} question${cleared > 1 ? "s sont sorties" : " est sortie"} de tes erreurs.`
            : `Une erreur disparaît après ${SUCCESSES_TO_CLEAR} bonnes réponses de suite.`}
        </p>
        <button
          type="button"
          onClick={onQuit}
          className="px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white cursor-pointer"
        >
          Retour aux cartes du jour
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-400">
        <span>
          Erreur <strong className="text-slate-900 dark:text-white">{index + 1}</strong> sur {items.length}
        </span>
        <button
          type="button"
          onClick={onQuit}
          className="font-semibold hover:underline cursor-pointer"
        >
          Quitter
        </button>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {chapterName(current.record)}
      </p>
      <QuestionCard
        question={current.question}
        selected={selected}
        onSelect={select}
        revealed={selected !== null}
      />
      {selected && (
        <>
          <QuestionCorrection question={current.question} selected={selected} />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={next}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              Continuer <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Cartes du jour + Erreurs de QCM à retravailler, toutes matières mélangées. */
export default function DueCardsPage() {
  const { ready, records, mistakes, reload } = useProgress();
  const [cards, setCards] = useState<FlashcardItem[] | null>(null);
  const [bank, setBank] = useState<Map<string, QcmBankItem>>(new Map());
  const [failed, setFailed] = useState(false);

  const [redo, setRedo] = useState<RedoItem[] | null>(null);
  const [openAnswerId, setOpenAnswerId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/cartes").then((res) => res.json()),
      fetch("/api/questions").then((res) => res.json()),
    ])
      .then(([allCards, qcmItems]: [FlashcardItem[], QcmBankItem[]]) => {
        setCards(allCards);
        setBank(new Map(qcmItems.map((item) => [item.question.id, item])));
      })
      .catch(() => setFailed(true));
  }, []);

  const startedCards = useMemo(() => {
    if (!cards) return null;
    return cards.filter((card) => records[card.id]);
  }, [cards, records]);

  const dueCardsCount = useMemo(() => {
    if (!startedCards) return 0;
    return startedCards.filter((c) => isDue(records[c.id])).length;
  }, [startedCards, records]);

  const mistakeList = useMemo(
    () =>
      Object.values(mistakes)
        // La version du site passe avant celle enregistrée avec l'erreur, qui peut manquer ou dater.
        .map((record) => refreshMistake(record, bank.get(record.questionId)))
        .sort((a, b) => b.wrongCount - a.wrongCount || b.lastFailedAt - a.lastFailedAt),
    [mistakes, bank]
  );

  const playableMistakes = useMemo(
    () => mistakeList.flatMap((record) => (record.question ? [{ record, source: record.question }] : [])),
    [mistakeList]
  );

  if (redo) {
    return (
      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
        <RedoMistakes
          items={redo}
          onQuit={() => {
            setRedo(null);
            reload();
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-8">
      <header className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Cartes du jour &amp; Erreurs
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tes cartes commencées et tes erreurs de QCM à consolider aujourd&apos;hui.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
            <Layers className="w-3.5 h-3.5" />
            <span>{ready ? dueCardsCount : "…"} dues</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {ready ? mistakeList.length : "…"} erreur{mistakeList.length > 1 ? "s" : ""}
            </span>
          </span>
        </div>
      </header>

      {/* SECTION 1 : ERREURS À REFAIRE (toujours visibles en priorité si présentes) */}
      <section id="erreurs" className="max-w-3xl mx-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Erreurs à refaire ({ready ? mistakeList.length : "…"})</span>
          </h2>
          {playableMistakes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setRedo(
                  playableMistakes.map(({ record, source }) => ({
                    record,
                    question: prepareQuestion(source),
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Refaire mes erreurs ({playableMistakes.length})</span>
            </button>
          )}
        </div>

        {ready && mistakeList.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-500 dark:text-slate-400">
            Aucune erreur enregistrée. Les questions ratées en QCM ou Test chronométré apparaîtront ici (disparition après {SUCCESSES_TO_CLEAR} réussites de suite).
          </div>
        ) : (
          <ul className="space-y-2.5">
            {mistakeList.map((record) => (
              <li
                key={record.questionId}
                className="rounded-2xl border border-red-200/80 dark:border-red-900/50 bg-white dark:bg-slate-900 p-4 space-y-2 shadow-2xs"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {chapterName(record)} · ratée {record.wrongCount} fois
                  {record.successes ? ` · réussie ${record.successes}/${SUCCESSES_TO_CLEAR}` : ""}
                </p>
                <div className="math-flow text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                  <MathText text={record.questionText} />
                </div>
                {openAnswerId === record.questionId && (
                  <div className="math-flow rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-3 text-sm text-emerald-950 dark:text-emerald-200">
                    <MathText text={record.correctAnswerText} />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAnswerId(
                        openAnswerId === record.questionId ? null : record.questionId
                      )
                    }
                    className="text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                  >
                    {openAnswerId === record.questionId
                      ? "Cacher la réponse"
                      : "Voir la réponse"}
                  </button>
                  <Link
                    href={`/${record.subjectId}/${record.chapterId}/synthese`}
                    className="text-blue-700 dark:text-sky-300 hover:underline"
                  >
                    Revoir la fiche
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      removeMistake(record.questionId);
                      reload();
                    }}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Retirer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* SECTION 2 : FLASHCARDS COMMENCÉES */}
      <section className="space-y-3">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Flashcards commencées</span>
          </h2>
        </div>

        {failed ? (
          <p className="text-center text-sm text-slate-600">
            Impossible de charger les cartes. Vérifie ta connexion.
          </p>
        ) : startedCards === null ? (
          <p className="text-center text-sm text-slate-500">Chargement…</p>
        ) : startedCards.length === 0 ? (
          <p className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Tu n&apos;as pas encore commencé de cartes. Ouvre l&apos;onglet « Cartes » d&apos;un chapitre : elles
            reviendront ici au bon moment.
          </p>
        ) : (
          <FlashcardDeck cards={startedCards} startWithDue />
        )}
      </section>

      <div className="max-w-3xl mx-auto">
        <ProgressBackup onImported={reload} />
      </div>
    </div>
  );
}
