"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Eye, Shuffle } from "lucide-react";
import type { FlashcardItem } from "@/types/pedagogy";
import {
  getSrsRecords,
  isDue,
  MASTERED_INTERVAL,
  rateFlashcardSrs,
  type SrsCardRecord,
  type SrsRating,
} from "@/lib/srs-storage";
import { cardTier, orderCards } from "@/lib/priority";
import MathText from "@/components/mdx/MathText";
import { ignoreShortcut } from "./QuestionCard";

interface FlashcardDeckProps {
  cards: FlashcardItem[];
  /** Chapitre des cartes, sauf si chaque carte porte le sien. */
  subjectId?: string;
  chapterId?: string;
  /** Ouvre directement les cartes à revoir aujourd'hui. */
  startWithDue?: boolean;
}

export const RATINGS: { rating: SrsRating; key: string; label: string; hint: string; style: string }[] = [
  { rating: "again", key: "1", label: "À revoir", hint: "aujourd'hui", style: "bg-red-600 hover:bg-red-700" },
  { rating: "good", key: "2", label: "Correct", hint: "dans 2 j ou plus", style: "bg-blue-600 hover:bg-blue-700" },
  { rating: "easy", key: "3", label: "Facile", hint: "dans 5 j ou plus", style: "bg-emerald-600 hover:bg-emerald-700" },
];

export default function FlashcardDeck({ cards, subjectId, chapterId, startWithDue = false }: FlashcardDeckProps) {
  const [records, setRecords] = useState<Record<string, SrsCardRecord>>({});
  const [mode, setMode] = useState<"all" | "due">("all");
  const [category, setCategory] = useState("all");
  /** Ordre fixé au début de la série : noter une carte ne change pas la liste en cours de route. */
  const [queue, setQueue] = useState<string[]>(() => cards.map((card) => card.id));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const categories = useMemo(() => Array.from(new Set(cards.map((card) => card.category))), [cards]);

  const start = useCallback(
    (nextMode: "all" | "due", nextCategory: string, shuffle = false) => {
      const now = Date.now();
      const saved = getSrsRecords();
      // Jamais vues, puis « À revoir », puis les autres. À égalité : l'ordre du chapitre, ou le hasard si on mélange.
      const tier = cardTier();
      const sorted = shuffle ? orderCards(cards) : [...cards].sort((a, b) => tier(a) - tier(b));
      const ids = sorted
        .filter((card) => nextCategory === "all" || card.category === nextCategory)
        .filter((card) => nextMode === "all" || isDue(saved[card.id], now))
        .map((card) => card.id);
      setRecords(saved);
      setMode(nextMode);
      setCategory(nextCategory);
      setQueue(ids);
      setIndex(0);
      setFlipped(false);
    },
    [cards]
  );

  useEffect(() => {
    start(startWithDue ? "due" : "all", "all");
    const wanted = new URLSearchParams(window.location.search).get("carte");
    // La carte demandée par la recherche passe en tête.
    if (wanted) setQueue((ids) => (ids.includes(wanted) ? [wanted, ...ids.filter((id) => id !== wanted)] : ids));
  }, [start, startWithDue, cards]);

  const card = byId.get(queue[index]);
  const dueCount = cards.filter((item) => isDue(records[item.id])).length;
  const knownCount = cards.filter((item) => (records[item.id]?.intervalDays ?? 0) >= MASTERED_INTERVAL).length;

  const move = useCallback(
    (step: number) => {
      setFlipped(false);
      setIndex((i) => Math.max(0, Math.min(queue.length - 1, i + step)));
    },
    [queue.length]
  );

  const rate = useCallback(
    (rating: SrsRating) => {
      if (!card) return;
      const updated = rateFlashcardSrs({
        cardId: card.id,
        subjectId: card.subjectId ?? subjectId ?? "",
        chapterId: card.chapterId ?? chapterId ?? "",
        rating,
      });
      setRecords((all) => ({ ...all, [card.id]: updated }));
      // Une carte « À revoir » repasse à la fin de la série.
      if (rating === "again") setQueue((ids) => [...ids, card.id]);
      setFlipped(false);
      setIndex((i) => i + 1);
    },
    [card, subjectId, chapterId]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!card || ignoreShortcut(event)) return;
      const rating = RATINGS.find((item) => item.key === event.key);
      if (event.code === "Space" && !(event.target as HTMLElement).closest("button, a")) {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === "ArrowRight") move(1);
      else if (event.key === "ArrowLeft") move(-1);
      else if (flipped && rating) rate(rating.rating);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, flipped, move, rate]);

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
      active
        ? "bg-blue-600 border-blue-600 text-white"
        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400"
    }`;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => start("all", category)} className={chip(mode === "all")}>
          Toutes ({cards.length})
        </button>
        <button type="button" onClick={() => start("due", category)} className={chip(mode === "due")}>
          <Clock className="w-3.5 h-3.5" /> À revoir ({dueCount})
        </button>
        <button type="button" onClick={() => start(mode, category, true)} className={chip(false)}>
          <Shuffle className="w-3.5 h-3.5" /> Mélanger
        </button>
        {categories.length > 1 && (
          <select
            aria-label="Type de carte"
            value={category}
            onChange={(event) => start(mode, event.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <option value="all">Tous les types</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        )}
        <span className="ml-auto text-xs font-semibold text-slate-500 dark:text-slate-400">
          Sues : {knownCount} / {cards.length}
        </span>
      </div>

      {!card ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {queue.length === 0 ? "Aucune carte à revoir aujourd'hui" : "Série terminée"}
          </h3>
          <button
            type="button"
            onClick={() => start("all", "all", true)}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            Revoir toutes les cartes
          </button>
        </div>
      ) : (
        <>
          <FlashcardFace
            card={card}
            flipped={flipped}
            label={`Carte ${index + 1} / ${queue.length}`}
            onFlip={() => setFlipped(!flipped)}
          />

          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => move(-1)}
              disabled={index === 0}
              aria-label="Carte précédente"
              className="px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            {flipped ? (
              RATINGS.map((item) => (
                <button
                  key={item.rating}
                  type="button"
                  onClick={() => rate(item.rating)}
                  title={`Touche ${item.key}`}
                  className={`flex-1 min-w-0 px-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer ${item.style}`}
                >
                  {item.label}
                  <span className="block text-[11px] font-medium opacity-90">{item.hint}</span>
                </button>
              ))
            ) : (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Eye className="w-4 h-4" /> Voir la réponse
              </button>
            )}
            <button
              type="button"
              onClick={() => move(1)}
              disabled={index >= queue.length - 1}
              aria-label="Carte suivante"
              className="px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Recto ou verso d'une carte. */
export function FlashcardFace({
  card,
  flipped,
  label,
  onFlip,
}: {
  card: FlashcardItem;
  flipped: boolean;
  label: string;
  onFlip: () => void;
}) {
  return (
    <div
      onClick={onFlip}
      className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-sky-500 p-5 sm:p-8 min-h-[280px] flex flex-col cursor-pointer shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
        <span>
          {label} · {card.category}
        </span>
        <span className="text-blue-600 dark:text-sky-400">{flipped ? "Réponse" : "Question"}</span>
      </div>

      <div className="my-auto py-6">
        {!flipped ? (
          <div className="math-flow text-center text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
            <MathText text={card.front} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="math-flow text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed">
              <MathText text={card.back} />
            </div>
            {card.formula && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 border-l-4 border-l-red-600 bg-red-50/40 dark:bg-red-950/25 p-3 text-slate-900 dark:text-white">
                <MathText text={card.formula} displayMode />
              </div>
            )}
            {card.tip && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-3 text-sm flex items-start gap-2.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="math-flow min-w-0">
                  <MathText text={card.tip} />
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {!flipped && (
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Touche la carte<span className="hidden sm:inline"> (ou la barre d&apos;espace)</span> pour voir la réponse
        </p>
      )}
    </div>
  );
}
