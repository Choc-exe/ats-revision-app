"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Eye, PenLine } from "lucide-react";
import type { QcmBankItem, QcmDifficulty, QcmQuestion } from "@/types/pedagogy";
import type { SessionBlock, SessionItem } from "@/lib/agent";
import { correctLetter, prepareQuestion } from "@/lib/qcm";
import { chapterKey, getChapterResults, getSrsRecords, markLater, rateFlashcardSrs, recordAnswer, recordQcmMistake, recordQcmSuccess, saveSession, type SrsRating } from "@/lib/srs-storage";
import { FlashcardFace, RATINGS } from "@/components/modules/FlashcardDeck";
import ActionBar, { Key } from "@/components/modules/ActionBar";
import QuestionCard, { ignoreShortcut, QuestionCorrection, showCorrection, showNext, useQuestionShortcuts } from "@/components/modules/QuestionCard";

export interface SessionAnswer {
  /** Nom affiché au bilan : le chapitre, ou la partie d'anglais. */
  group: string;
  href: string;
  difficulty: QcmDifficulty;
  result: "right" | "wrong" | "skipped";
}

export interface SessionSummary {
  seconds: number;
  cards: number;
  right: number;
  questions: number;
  /** Une entrée par question posée, dans l'ordre. */
  answers: SessionAnswer[];
  errors: { subjectId: string; chapterId: string; chapter: string; question: QcmQuestion }[];
}

interface Entry {
  item: SessionItem;
  block: SessionBlock;
}

/** Une question ratée revient après quelques autres, avec ses choix remélangés. */
const RETRY_AFTER = 4;

export default function SessionRun({
  blocks,
  practice = false,
  chosen = false,
  groupOf,
  onEnd,
}: {
  blocks: SessionBlock[];
  /** Entraînement simple : une question ratée ne revient pas, et « Passer » ne saute que la question. */
  practice?: boolean;
  /** Chapitres cochés par l'élève : « Passer » ne saute que la question ou la fiche, jamais tout le chapitre. */
  chosen?: boolean;
  /** Regroupement du bilan, par chapitre si rien n'est donné. */
  groupOf?: (item: QcmBankItem) => string;
  onEnd: (summary: SessionSummary) => void;
}) {
  const [queue, setQueue] = useState<Entry[]>(() =>
    blocks.flatMap((block) => block.items.map((item) => ({ item, block })))
  );
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const startedAt = useRef(Date.now());
  const summary = useRef<SessionSummary>({ seconds: 0, cards: 0, right: 0, questions: 0, answers: [], errors: [] });
  /** Chapitres déjà travaillés avant la séance : on n'y passe qu'une question, pas le chapitre. */
  const [known] = useState(
    () =>
      new Set([
        ...Object.keys(getChapterResults()),
        ...Object.values(getSrsRecords()).map((record) => chapterKey(record.subjectId, record.chapterId)),
      ])
  );

  const entry = queue[index];
  const item = entry?.item;
  // L'ordre des choix est tiré une seule fois par passage.
  const question = useMemo(
    () => (item?.kind === "question" ? prepareQuestion(item.item.question) : undefined),
    [item]
  );

  const finish = useCallback(() => {
    const result = { ...summary.current, seconds: Math.floor((Date.now() - startedAt.current) / 1000) };
    if (result.cards + result.questions > 0) {
      saveSession({
        date: Date.now(),
        minutes: Math.max(1, Math.round(result.seconds / 60)),
        right: result.right,
        questions: result.questions,
        cards: result.cards,
      });
    }
    onEnd(result);
  }, [onEnd]);

  const next = useCallback(() => {
    setSelected(null);
    setFlipped(false);
    if (index + 1 >= queue.length) finish();
    else setIndex(index + 1);
    const upcoming = queue[index + 1]?.item;
    showNext(question, upcoming?.kind === "question" ? upcoming.item.question : undefined);
  }, [index, queue, question, finish]);

  const note = (source: QcmBankItem, result: SessionAnswer["result"]) =>
    summary.current.answers.push({
      group: groupOf?.(source) ?? `${source.subjectTitle}, ${source.chapterTitle}`,
      href: `/${source.subjectId}/${source.chapterId}/synthese`,
      difficulty: source.question.difficulty,
      result,
    });

  const answer = (letter: string) => {
    if (!question || item?.kind !== "question" || selected) return;
    setSelected(letter);
    setTimeout(showCorrection);
    const { item: source, retry } = item;
    const right = letter === correctLetter(question);
    if (!retry) {
      summary.current.questions++;
      note(source, right ? "right" : "wrong");
      if (right) summary.current.right++;
      recordAnswer(source.subjectId, source.chapterId, right);
    }
    if (right) {
      recordQcmSuccess(question.id);
      return;
    }
    recordQcmMistake(source);
    if (!summary.current.errors.some((error) => error.question.id === question.id)) {
      summary.current.errors.push({
        subjectId: source.subjectId,
        chapterId: source.chapterId,
        chapter: `${source.subjectTitle}, ${source.chapterTitle}`,
        question,
      });
    }
    if (!retry && !practice) {
      setQueue((all) => {
        const copy = [...all];
        copy.splice(Math.min(copy.length, index + 1 + RETRY_AFTER), 0, {
          block: entry.block,
          item: { kind: "question", item: source, retry: true },
        });
        return copy;
      });
    }
  };

  const rate = useCallback(
    (rating: SrsRating) => {
      if (item?.kind !== "card") return;
      const { card } = item;
      rateFlashcardSrs({ cardId: card.id, subjectId: card.subjectId ?? "", chapterId: card.chapterId ?? "", rating });
      summary.current.cards++;
      if (rating === "again") {
        // La carte oubliée revient dans la même séance.
        const copy = [...queue];
        copy.splice(Math.min(copy.length, index + 1 + RETRY_AFTER), 0, entry);
        setQueue(copy);
        setFlipped(false);
        setIndex(index + 1);
        return;
      }
      next();
    },
    [item, entry, queue, index, next]
  );

  /** Passe la question. Si le chapitre n'a jamais été travaillé, il sort de la séance, sans compter d'erreur. */
  const pass = () => {
    if (item?.kind !== "question" && item?.kind !== "read") return;
    const { subjectId, chapterId } = item.kind === "question" ? item.item : item;
    if (item.kind === "question") {
      if (!item.retry) note(item.item, "skipped");
      if (practice || known.has(chapterKey(subjectId, chapterId))) return next();
    }
    if (chosen) return next();
    const belongs = ({ item: other }: Entry) => {
      const owner = other.kind === "question" ? other.item : other.kind === "card" ? other.card : other.kind === "read" ? other : null;
      return owner?.subjectId === subjectId && owner?.chapterId === chapterId;
    };
    markLater(subjectId, chapterId);
    const rest = queue.filter((other, i) => i < index || !belongs(other));
    setQueue(rest);
    if (index >= rest.length) finish();
    window.scrollTo({ top: 0 });
  };

  useQuestionShortcuts({ question, revealed: selected !== null, onSelect: answer, onNext: next });
  useEffect(() => {
    if (item?.kind !== "card") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (ignoreShortcut(event)) return;
      const rating = RATINGS.find((option) => option.key === event.key);
      if (event.code === "Space" && !(event.target as HTMLElement).closest("button, a")) {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (flipped && rating) rate(rating.rating);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, flipped, rate]);

  if (!entry || !item) return null;
  const primary =
    "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer";

  const skip = (
    <button
      type="button"
      onClick={pass}
      className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
    >
      Passer
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 truncate font-bold text-slate-900 dark:text-white">{entry.block.title}</span>
          <span className="shrink-0 flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <span className="tabular-nums" aria-label={`Question ${index + 1} sur ${queue.length}`}>
              {index + 1} / {queue.length}
            </span>
            <button type="button" onClick={finish} className="font-semibold hover:underline cursor-pointer">
              Terminer
            </button>
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className="h-full bg-blue-600" style={{ width: `${(100 * index) / queue.length}%` }} />
        </div>
      </div>

      {item.kind === "card" && (
        <>
          <FlashcardFace
            key={index}
            card={item.card}
            chapter={`${item.card.subjectId}/${item.card.chapterId}`}
            flipped={flipped}
            label="Question"
            onFlip={() => setFlipped(!flipped)}
          />
          {flipped ? (
            <div className="flex gap-2">
              {RATINGS.map((option) => (
                <button
                  key={option.rating}
                  type="button"
                  onClick={() => rate(option.rating)}
                  className={`flex-1 min-w-0 px-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer ${option.style}`}
                >
                  {option.label}
                  <span className="block text-[0.6875rem] font-medium opacity-90">{option.hint}</span>
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            >
              <Eye className="w-4 h-4" /> Voir la réponse
            </button>
          )}
        </>
      )}

      {item.kind === "question" && question && (
        <>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {item.item.subjectTitle}, {item.item.chapterTitle}
            {item.retry && " · deuxième essai"}
          </p>
          <QuestionCard question={question} selected={selected} onSelect={answer} revealed={selected !== null} />
          {selected ? (
            <>
              <QuestionCorrection question={question} selected={selected} />
              <ActionBar hint={<><Key>Entrée</Key> pour continuer</>}>
                <Link
                  href={`/${item.item.subjectId}/${item.item.chapterId}/synthese`}
                  target="_blank"
                  className="shrink-0 px-2 py-3 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline"
                >
                  Relire la fiche
                </Link>
                <button type="button" onClick={next} className={`${primary} flex-1 lg:flex-none`}>
                  Continuer <ArrowRight className="w-4 h-4" />
                </button>
              </ActionBar>
            </>
          ) : (
            skip
          )}
        </>
      )}

      {(item.kind === "read" || item.kind === "work") && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 space-y-4">
          {item.kind === "read" ? <BookOpen className="w-8 h-8 text-blue-600" /> : <PenLine className="w-8 h-8 text-blue-600" />}
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{item.label}</h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {item.kind === "read"
              ? "Lis la fiche une fois, puis ferme-la et essaie de réécrire les formules de mémoire. Les cartes qui suivent vérifient ce que tu as retenu."
              : `Prends une feuille et travaille ${item.minutes} minutes, sans calculatrice. Ouvre le corrigé seulement à la fin, puis reviens ici.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={item.kind === "read" ? `/${item.subjectId}/${item.chapterId}/synthese` : item.href}
              target="_blank"
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700"
            >
              {item.kind === "read" ? "Ouvrir la fiche" : "Ouvrir le sujet"}
            </Link>
            <button type="button" onClick={next} className={primary}>
              {item.kind === "read" ? "J'ai lu" : "J'ai fini"} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {item.kind === "read" && skip}
        </div>
      )}
    </div>
  );
}
