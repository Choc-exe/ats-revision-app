"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Play, Trash2 } from "lucide-react";
import type { QcmBankItem, QcmQuestion } from "@/types/pedagogy";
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
import QuestionCard, { QuestionCorrection, useQuestionShortcuts } from "@/components/modules/QuestionCard";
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

/** Repose les questions du carnet, une par une, sans montrer la réponse. */
function Redo({ items, onQuit }: { items: RedoItem[]; onQuit: () => void }) {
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
      if (recordQcmSuccess(current.record.questionId) === "removed") setCleared((n) => n + 1);
    } else {
      recordQcmMistake({ ...current.record, question: current.question.source });
    }
  };
  const next = () => {
    setSelected(null);
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  };
  useQuestionShortcuts({ question: current?.question, revealed: selected !== null, onSelect: select, onNext: next });

  if (!current) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        <p className="text-lg font-bold text-slate-900 dark:text-white">
          {right} bonne{right > 1 ? "s" : ""} réponse{right > 1 ? "s" : ""} sur {items.length}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {cleared > 0
            ? `${cleared} question${cleared > 1 ? "s sont sorties" : " est sortie"} du carnet.`
            : `Une question sort du carnet après ${SUCCESSES_TO_CLEAR} bonnes réponses de suite.`}
        </p>
        <button type="button" onClick={onQuit} className="px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white cursor-pointer">
          Retour au carnet
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-400">
        <span>
          Question <strong className="text-slate-900 dark:text-white">{index + 1}</strong> sur {items.length}
        </span>
        <button type="button" onClick={onQuit} className="font-semibold hover:underline cursor-pointer">
          Quitter
        </button>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{chapterName(current.record)}</p>
      <QuestionCard question={current.question} selected={selected} onSelect={select} revealed={selected !== null} />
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

export default function MistakesPage() {
  const { ready, mistakes, records, reload } = useProgress();
  const [bank, setBank] = useState<Map<string, QcmBankItem>>(new Map());
  const [redo, setRedo] = useState<RedoItem[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // La version du site passe avant celle enregistrée avec l'erreur, qui peut manquer ou dater.
  useEffect(() => {
    fetch("/api/questions")
      .then((response) => response.json())
      .then((items: QcmBankItem[]) => setBank(new Map(items.map((item) => [item.question.id, item]))))
      .catch(() => {});
  }, []);

  const list = useMemo(
    () =>
      Object.values(mistakes)
        .map((record) => refreshMistake(record, bank.get(record.questionId)))
        .sort((a, b) => b.wrongCount - a.wrongCount || b.lastFailedAt - a.lastFailedAt),
    [mistakes, bank]
  );
  const playable = list.flatMap((record) => (record.question ? [{ record, source: record.question }] : []));
  const due = Object.values(records).filter((record) => isDue(record)).length;

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Carnet d&apos;erreurs</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Tes erreurs de QCM. Chacune sort du carnet après {SUCCESSES_TO_CLEAR} bonnes réponses de suite.
        </p>
      </header>

      {redo ? (
        <Redo
          items={redo}
          onQuit={() => {
            setRedo(null);
            reload();
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {playable.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setRedo(playable.map(({ record, source }) => ({ record, question: prepareQuestion(source) })))
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                <Play className="w-4 h-4" /> Refaire mes erreurs ({playable.length})
              </button>
            )}
            {due > 0 && (
              <Link
                href="/cartes-du-jour"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
              >
                Cartes du jour ({due})
              </Link>
            )}
          </div>

          {ready && list.length === 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Aucune erreur pour l&apos;instant. Les questions ratées dans les QCM et les tests arrivent ici.
            </div>
          )}

          <ul className="space-y-2">
            {list.map((record) => (
              <li
                key={record.questionId}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {chapterName(record)} · ratée {record.wrongCount} fois
                  {record.successes ? `, réussie ${record.successes} fois` : ""}
                </p>
                <div className="math-flow text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                  <MathText text={record.questionText} />
                </div>
                {open === record.questionId && (
                  <div className="math-flow rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                    <MathText text={record.correctAnswerText} />
                  </div>
                )}
                <div className="flex flex-wrap gap-4 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setOpen(open === record.questionId ? null : record.questionId)}
                    className="text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
                  >
                    {open === record.questionId ? "Cacher la réponse" : "Voir la réponse"}
                  </button>
                  <Link href={`/${record.subjectId}/${record.chapterId}/synthese`} className="text-blue-700 dark:text-sky-300 hover:underline">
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
          <ProgressBackup onImported={reload} />
        </>
      )}
    </div>
  );
}
