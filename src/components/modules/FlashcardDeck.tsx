"use client";

import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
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
import { CHAPTER_CURVES } from "@/lib/chapter-curves";
import { shortTitle } from "@/lib/curriculum";
import { subjectStyle } from "@/lib/subject-style";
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
  /** Carte qui vient d'être notée : elle s'en va par-dessus la suivante, déjà en place. On n'attend jamais la fin du mouvement. */
  const [gone, setGone] = useState<{ card: FlashcardItem; place: number; rating: SrsRating } | null>(null);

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
      setGone(null);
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
  /** La carte suivante se prépare à l'avance, cachée : ses formules sont prêtes quand son tour vient. */
  const nextPlace = useDeferredValue(index + 1, 0);
  const next = nextPlace > index ? byId.get(queue[nextPlace]) : undefined;
  const chapterOf = (item: FlashcardItem) => `${item.subjectId ?? subjectId}/${item.chapterId ?? chapterId}`;
  const dueCount = cards.filter((item) => isDue(records[item.id])).length;
  const knownCount = cards.filter((item) => (records[item.id]?.intervalDays ?? 0) >= MASTERED_INTERVAL).length;

  const move = useCallback(
    (step: number) => {
      setGone(null);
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
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setGone({ card, place: index, rating });
      setFlipped(false);
      setIndex(index + 1);
    },
    [card, index, subjectId, chapterId]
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
    <div className="space-y-4">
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
          <div className="relative isolate mb-7">
            {/* Le reste du paquet dépasse un peu dessous, jusqu'à la dernière carte. */}
            {index < queue.length - 2 && <span aria-hidden className={`${UNDER} inset-x-5 -bottom-3`} />}
            {index < queue.length - 1 && <span aria-hidden className={`${UNDER} inset-x-2.5 -bottom-1.5`} />}
            {gone && (
              <FlashcardFace
                key={`${gone.place} ${gone.card.id}`}
                card={gone.card}
                chapter={chapterOf(gone.card)}
                flipped
                leaving={gone.rating}
                onGone={() => setGone(null)}
              />
            )}
            <FlashcardFace
              key={`${index} ${card.id}`}
              card={card}
              chapter={chapterOf(card)}
              flipped={flipped}
              label={`Carte ${index + 1} / ${queue.length}`}
              onFlip={() => setFlipped(!flipped)}
            />
            {next && <FlashcardFace key={`${nextPlace} ${next.id}`} card={next} chapter={chapterOf(next)} flipped={false} waiting />}
          </div>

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
                  <span className="block text-[0.6875rem] font-medium opacity-90">{item.hint}</span>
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

/** Le texte d'une carte ne change pas : ses formules ne sont pas recalculées quand elle se retourne ou s'en va. */
const CardText = memo(MathText);

/** Bord d'une carte restée dans le paquet. */
const UNDER = "absolute z-0 top-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900";

/** Petite courbe du chapitre, dans le même dessin que le logo : en jaune, sa référence. */
function ChapterCurve({ chapter }: { chapter: string }) {
  const drawing = CHAPTER_CURVES[chapter];
  if (!drawing) return null;
  return (
    <svg viewBox="7 3 146 94" fill="none" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="w-11 shrink-0 overflow-visible">
      <path d={drawing.target} strokeWidth={7} className="stroke-amber-400" />
      <path d={drawing.curve} className="stroke-(--tint)" />
      {drawing.dots && <path d={drawing.dots} strokeWidth={14} className="stroke-amber-400" />}
    </svg>
  );
}

/** Une face de la carte. Celle qui est cachée ne se lit pas, même avec un lecteur d'écran. */
function Side({ hidden, back = false, children }: { hidden: boolean; back?: boolean; children: React.ReactNode }) {
  return (
    <div
      aria-hidden={hidden}
      inert={hidden}
      className={`[grid-area:1/1] min-w-0 flex flex-col rounded-2xl border border-slate-300 dark:border-slate-700 group-hover:border-blue-400 dark:group-hover:border-sky-500 bg-white dark:bg-slate-900 p-5 sm:p-7 [backface-visibility:hidden] ${
        back ? "[transform:rotateY(180deg)]" : "bristol"
      }`}
    >
      {children}
    </div>
  );
}

/** Une carte de révision : elle se retourne pour montrer la réponse. */
export function FlashcardFace({
  card,
  chapter,
  flipped,
  label = "",
  waiting = false,
  leaving,
  onFlip,
  onGone,
}: {
  card: FlashcardItem;
  /** « matière/chapitre » : la carte dit d'où elle vient, utile quand un paquet mélange les chapitres. */
  chapter: string;
  flipped: boolean;
  label?: string;
  /** Prête mais cachée : c'est la prochaine du paquet. */
  waiting?: boolean;
  /** Note qui vient d'être donnée : la carte s'en va, sur le côté ou sous le paquet. */
  leaving?: SrsRating;
  onFlip?: () => void;
  onGone?: () => void;
}) {
  const [subjectId, chapterId] = chapter.split("/");
  const { text, tint } = subjectStyle(subjectId);
  const head = (right: string) => (
    <div className="flex items-center gap-3 border-b-2 border-(--tint) pb-3 text-xs text-slate-600 dark:text-slate-400">
      <ChapterCurve chapter={chapter} />
      <span className="min-w-0 leading-snug">
        <strong className={`block text-sm ${text}`}>{shortTitle(subjectId, chapterId)}</strong>
        {card.category}
      </span>
      <span className="ml-auto shrink-0 font-semibold tabular-nums">{right}</span>
    </div>
  );
  const place = waiting
    ? "absolute inset-0 overflow-hidden invisible"
    : leaving
      ? `absolute z-20 inset-x-0 top-0 pointer-events-none ${leaving === "again" ? "card-under" : "card-away"}`
      : "relative z-10 cursor-pointer";
  return (
    <div onClick={onFlip} onAnimationEnd={onGone} aria-hidden={Boolean(leaving)} className={`group ${tint} ${place} [perspective:1800px]`}>
      <div
        className={`grid min-h-[19rem] transition-transform duration-[180ms] ease-out motion-reduce:transition-none [transform-style:preserve-3d] ${
          flipped ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        <Side hidden={flipped}>
          {head(label)}
          <div className="math-flow my-auto py-6 text-center text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-relaxed text-balance">
            <CardText text={card.front} />
          </div>
          <p className="text-center text-xs text-slate-600 dark:text-slate-400">
            Touche la carte<span className="hidden sm:inline"> (ou la barre d&apos;espace)</span> pour voir la réponse
          </p>
        </Side>
        <Side hidden={!flipped} back>
          {head("Réponse")}
          <div className="my-auto py-5 space-y-4">
            <div className="math-flow text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed">
              <CardText text={card.back} />
            </div>
            {card.formula && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 border-l-4 border-l-red-600 bg-red-50/40 dark:bg-red-950/25 p-3 text-slate-900 dark:text-white">
                <CardText text={card.formula} displayMode />
              </div>
            )}
            {card.tip && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-3 text-sm flex items-start gap-2.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="math-flow min-w-0">
                  <CardText text={card.tip} />
                </span>
              </div>
            )}
          </div>
        </Side>
      </div>
    </div>
  );
}
