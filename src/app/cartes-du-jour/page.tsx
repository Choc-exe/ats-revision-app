"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff, Play, Trash2 } from "lucide-react";
import type { FlashcardItem, QcmBankItem, QcmQuestion } from "@/types/pedagogy";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { correctLetter, prepareQuestion } from "@/lib/qcm";
import {
  isDue,
  recordQcmMistake,
  recordQcmSuccess,
  refreshMistake,
  removeMistake,
  restoreMistake,
  SUCCESSES_TO_CLEAR,
  type MistakeRecord,
} from "@/lib/srs-storage";
import { useProgress } from "@/components/home/useProgress";
import MathText from "@/components/mdx/MathText";
import FlashcardDeck from "@/components/modules/FlashcardDeck";
import ActionBar, { Key } from "@/components/modules/ActionBar";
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
          Retour
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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
          <ActionBar hint={<><Key>Entrée</Key> pour continuer</>}>
            <button
              type="button"
              onClick={next}
              className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              Continuer <ArrowRight className="w-4 h-4" />
            </button>
          </ActionBar>
        </>
      )}
    </div>
  );
}

type View = "cartes" | "erreurs";

/** Cartes du jour ou erreurs de QCM, toutes matières mélangées : une liste à la fois. */
export default function DueCardsPage() {
  const { ready, records, mistakes, reload } = useProgress();
  const [cards, setCards] = useState<FlashcardItem[] | null>(null);
  const [bank, setBank] = useState<Map<string, QcmBankItem>>(new Map());
  const [failed, setFailed] = useState(false);

  const [redo, setRedo] = useState<RedoItem[] | null>(null);
  const [openAnswerId, setOpenAnswerId] = useState<string | null>(null);
  /** Null tant que la progression n'est pas lue : on ouvre alors ce que le lien demande, ou ce qu'il y a à faire. */
  const [chosen, setChosen] = useState<View | null>(null);
  const [removed, setRemoved] = useState<MistakeRecord | null>(null);

  useEffect(() => {
    const follow = () => window.location.hash === "#erreurs" && setChosen("erreurs");
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  // Le retrait peut être annulé pendant quelques secondes.
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), 8000);
    return () => clearTimeout(timer);
  }, [removed]);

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
      <div className="page-narrow">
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

  const view: View = chosen ?? (ready && dueCardsCount === 0 && mistakeList.length > 0 ? "erreurs" : "cartes");
  const views: { id: View; label: string; count: number }[] = [
    { id: "cartes", label: "Cartes à revoir", count: dueCardsCount },
    { id: "erreurs", label: "Erreurs à refaire", count: mistakeList.length },
  ];
  const action =
    "inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer";

  return (
    <div className="page-narrow space-y-5">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">À revoir aujourd&apos;hui</h1>

      <div role="tablist" aria-label="Que revoir ?" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
        {views.map(({ id, label, count }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => setChosen(id)}
            className={`flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-sm font-bold cursor-pointer ${
              view === id
                ? "bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {label}
            <span className={`tabular-nums ${view === id ? "text-blue-700 dark:text-sky-300" : ""}`}>{ready ? count : "…"}</span>
          </button>
        ))}
      </div>

      {view === "erreurs" ? (
        <section aria-label="Erreurs à refaire" className="space-y-3">
          {playableMistakes.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setRedo(playableMistakes.map(({ record, source }) => ({ record, question: prepareQuestion(source) })))
              }
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-base font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              <Play className="w-5 h-5" /> Refaire {playableMistakes.length > 1 ? `ces ${playableMistakes.length} questions` : "cette question"}
            </button>
          )}
          {ready && mistakeList.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Aucune erreur à refaire. Les questions ratées en QCM arrivent ici, et en sortent après {SUCCESSES_TO_CLEAR}{" "}
              bonnes réponses de suite.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {mistakeList.map((record) => {
                const open = openAnswerId === record.questionId;
                return (
                  <li
                    key={record.questionId}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-4 pb-1.5 space-y-2"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {chapterName(record)}. Ratée {record.wrongCount} fois.
                      {record.successes ? " Encore une bonne réponse pour la sortir." : ""}
                    </p>
                    <div className="math-flow text-base font-semibold text-slate-900 dark:text-white leading-relaxed">
                      <MathText text={record.questionText} />
                    </div>
                    {open && (
                      <div className="math-flow rounded-xl border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-sm text-emerald-950 dark:text-emerald-200">
                        <MathText text={record.correctAnswerText} />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center -mx-3">
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenAnswerId(open ? null : record.questionId)}
                        className={`${action} text-blue-700 dark:text-sky-300`}
                      >
                        {open ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} Réponse
                      </button>
                      <Link
                        href={`/${record.subjectId}/${record.chapterId}/synthese`}
                        className={`${action} text-blue-700 dark:text-sky-300`}
                      >
                        <BookOpen className="w-4 h-4" /> Fiche
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          removeMistake(record.questionId);
                          setRemoved(record);
                          reload();
                        }}
                        className={`${action} ml-auto text-slate-600 dark:text-slate-400`}
                      >
                        <Trash2 className="w-4 h-4" /> Retirer
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : failed ? (
        <p className="text-center text-sm text-slate-600">Impossible de charger les cartes. Vérifie ta connexion.</p>
      ) : startedCards === null ? (
        <p className="text-center text-sm text-slate-500">Chargement…</p>
      ) : startedCards.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Tu n&apos;as pas encore commencé de cartes. Ouvre l&apos;onglet « Cartes » d&apos;un chapitre : elles
          reviendront ici au bon moment.
        </p>
      ) : (
        <FlashcardDeck cards={startedCards} startWithDue />
      )}

      <div className="pt-4">
        <ProgressBackup onImported={reload} />
      </div>

      {removed && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-4 z-40 mx-auto max-w-md rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 pl-4 pr-2 py-1.5 flex items-center justify-between gap-3 text-sm font-semibold shadow-lg"
        >
          Question retirée de tes erreurs.
          <button
            type="button"
            onClick={() => {
              restoreMistake(removed);
              setRemoved(null);
              reload();
            }}
            className="px-3 py-2.5 rounded-lg font-bold underline underline-offset-2 cursor-pointer"
          >
            Annuler
          </button>
        </div>
      )}
    </div>
  );
}
