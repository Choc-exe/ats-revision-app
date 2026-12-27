"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookA, Check, ChevronRight, MessagesSquare, Newspaper, Play, SpellCheck, Timer, type LucideIcon } from "lucide-react";
import type { SessionBlock } from "@/lib/agent";
import {
  buildEnglishSession,
  ENGLISH_PARTS,
  estimateMinutes,
  partOfCard,
  partOfQuestion,
  splitCounts,
  type EnglishData,
  type EnglishPart,
} from "@/lib/english";
import { cardTier, questionTier } from "@/lib/priority";
import { subjectStyle } from "@/lib/subject-style";

const LENGTHS = [10, 20, 30, 50];
const CHOICE_KEY = "ats-english-choice-v1";
const ALL = ENGLISH_PARTS.map((part) => part.id);
const ICONS: Record<EnglishPart, LucideIcon> = {
  grammaire: SpellCheck,
  vocabulaire: BookA,
  methode: MessagesSquare,
  articles: Newspaper,
};

const cardsText = (count: number) => `${count} carte${count > 1 ? "s" : ""}`;

/** Nombre modifiable : un clic le sélectionne, et la séance suit ce qu'on tape. */
function CountField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  // Ce qui est en train d'être tapé : le champ peut rester vide un instant.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      title="Clique pour changer le nombre"
      value={draft ?? value}
      onFocus={(event) => event.target.select()}
      onClick={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
        setDraft(digits);
        if (digits) onChange(Number(digits));
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        setDraft(null);
        onChange(Math.max(0, value + (event.key === "ArrowUp" ? 1 : -1)));
      }}
      onBlur={() => setDraft(null)}
      className="w-16 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 py-1.5 text-center text-xl font-extrabold tabular-nums text-slate-900 dark:text-white hover:border-blue-500 dark:hover:border-sky-400"
    />
  );
}

interface EnglishSetupProps {
  data: EnglishData;
  onStart: (blocks: SessionBlock[]) => void;
}

export default function EnglishSetup({ data, onStart }: EnglishSetupProps) {
  const [parts, setParts] = useState<Set<EnglishPart>>(() => new Set(ALL));
  const [total, setTotal] = useState(20);
  const [qcmShare, setQcmShare] = useState(70);
  // Un nombre plus grand que la séance a été demandé.
  const [tooMany, setTooMany] = useState(false);

  // Les réglages de la dernière fois sont repris.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? "{}");
      const known = ALL.filter((id) => Array.isArray(saved.parts) && saved.parts.includes(id));
      if (known.length > 0) setParts(new Set(known));
      if (LENGTHS.includes(saved.total)) setTotal(saved.total);
      if (typeof saved.qcmShare === "number" && saved.qcmShare >= 0 && saved.qcmShare <= 100) setQcmShare(saved.qcmShare);
    } catch {
      // Réglages illisibles : on garde ceux de départ.
    }
  }, []);

  const sizes = useMemo(() => {
    const [ofQuestion, ofCard] = [questionTier(), cardTier()];
    return ENGLISH_PARTS.map(({ id, label }) => {
      const questions = data.bank.filter((item) => partOfQuestion(item) === id);
      const cards = data.cards.filter((card) => partOfCard(card) === id);
      const seen = questions.filter((item) => ofQuestion(item) > 0).length + cards.filter((card) => ofCard(card) > 0).length;
      return { id, label, qcm: questions.length, cards: cards.length, seen: Math.round((100 * seen) / (questions.length + cards.length)) };
    });
  }, [data]);

  const empty = parts.size === 0;
  const wanted = Math.round((total * qcmShare) / 100);
  const counts = splitCounts(data, parts, total, qcmShare);
  // Sans partie choisie, on garde à l'écran la répartition demandée.
  const shown = empty ? { qcm: wanted, cards: total - wanted } : counts;
  const size = shown.qcm + shown.cards;

  const toggle = (id: EnglishPart) => {
    const next = new Set(parts);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setParts(next);
  };

  /** Le reste de la séance est fait de cartes. */
  const setQcm = (count: number) => {
    setTooMany(count < 0 || count > total);
    setQcmShare((100 * Math.min(total, Math.max(0, count))) / total);
  };

  const start = () => {
    try {
      localStorage.setItem(CHOICE_KEY, JSON.stringify({ parts: [...parts], total, qcmShare }));
    } catch {
      // Stockage bloqué : la séance démarre quand même.
    }
    onStart(buildEnglishSession(data, { parts, total, qcmShare }));
  };

  let note = "";
  if (tooMany) note = `La séance s'arrête à ${total}. Choisis une longueur plus grande pour en mettre plus.`;
  else if (empty) note = "";
  else if (size < total)
    note = `Il n'y a que ${counts.qcm} QCM${counts.cards > 0 ? ` et ${cardsText(counts.cards)}` : ""} dans ce choix.`;
  else if (counts.qcm > wanted)
    note = `Il n'y a ${counts.cards > 0 ? `que ${cardsText(counts.cards)}` : "pas de cartes"} dans ce choix. Des QCM complètent la séance.`;
  else if (counts.qcm < wanted) note = `Il n'y a que ${counts.qcm} QCM dans ce choix. Des cartes complètent la séance.`;

  const title = "text-sm font-bold text-slate-900 dark:text-white";
  const line = "border-t border-slate-200 dark:border-slate-800";

  return (
    <>
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="p-4 sm:p-6 space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={title}>Que veux-tu travailler ?</h2>
            <button
              type="button"
              onClick={() => setParts(new Set())}
              disabled={empty}
              className="shrink-0 -my-1 py-1 text-sm font-semibold text-blue-700 dark:text-sky-300 enabled:hover:underline enabled:cursor-pointer disabled:opacity-40"
            >
              Tout désélectionner
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5 sm:gap-3">
            {sizes.map(({ id, label, qcm, cards, seen }) => {
              const active = parts.has(id);
              const Icon = ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(id)}
                  className={`flex items-start gap-3 rounded-xl border-2 p-3 sm:p-3.5 text-left cursor-pointer transition-colors ${
                    active
                      ? "border-blue-600 dark:border-sky-400 bg-blue-50/60 dark:bg-sky-950/40"
                      : "border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-sky-400"
                  }`}
                >
                  <Icon className={`w-5 h-5 mt-px shrink-0 ${active ? "text-blue-600 dark:text-sky-400" : "text-slate-400 dark:text-slate-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">{label}</span>
                    <span className="block text-xs text-slate-600 dark:text-slate-400">
                      {qcm} QCM{cards > 0 && `, ${cardsText(cards)}`}
                      {/* Sur téléphone, le pourcentage suffit : la page reste courte. */}
                      <span className="sm:hidden">, {seen}&nbsp;% déjà vu</span>
                    </span>
                    <span className="mt-2 hidden sm:flex items-center gap-2.5">
                      <span className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <span className={`block h-full rounded-full ${subjectStyle("anglais").bar}`} style={{ width: `${seen}%` }} />
                      </span>
                      <span className="shrink-0 min-w-[5.25rem] text-right text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {seen}&nbsp;% déjà vu
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center ${
                      active ? "bg-blue-600 border-blue-600 text-white" : "border-slate-400 dark:border-slate-500"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" strokeWidth={3.5} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`${line} p-4 sm:p-6 grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-10`}>
          <div className="space-y-3">
            <h2 className={title}>Longueur de la séance</h2>
            <div className="grid grid-cols-4 sm:inline-grid gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
              {LENGTHS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={total === value}
                  onClick={() => {
                    setTotal(value);
                    setTooMany(false);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-sm font-bold tabular-nums cursor-pointer ${
                    total === value
                      ? "bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-300"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className={title}>Proportion de QCM et de cartes</h2>
            <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-2">
                <CountField label="Nombre de QCM" value={shown.qcm} onChange={setQcm} />
                QCM
              </span>
              {/* Le mot avant le nombre : les deux champs restent calés aux deux bouts du curseur. */}
              <span className="flex items-center gap-2">
                carte{shown.cards > 1 ? "s" : ""}
                <CountField label="Nombre de cartes" value={shown.cards} onChange={(count) => setQcm(total - count)} />
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={size}
              step={1}
              value={shown.qcm}
              onChange={(event) => setQcm(Number(event.target.value))}
              aria-label="Proportion de QCM et de cartes"
              aria-valuetext={`${shown.qcm} QCM, ${cardsText(shown.cards)}`}
              style={{ "--range-progress": `${(100 * shown.qcm) / size}%` } as React.CSSProperties}
              className="ats-range-slider ats-range-mix"
            />
            <p role="status" className="text-xs text-slate-600 dark:text-slate-400 empty:hidden">
              {note}
            </p>
          </div>
        </div>

        {/* Sur téléphone, le résumé et le bouton restent en bas de l'écran. */}
        <div
          className={`${line} sticky bottom-0 sm:static z-10 rounded-b-2xl bg-white dark:bg-slate-900 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 flex items-center justify-between gap-4 sm:gap-6`}
        >
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {empty ? (
              "Choisis au moins une partie."
            ) : (
              <>
                <strong className="block text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  {[counts.qcm > 0 && `${counts.qcm} QCM`, counts.cards > 0 && cardsText(counts.cards)].filter(Boolean).join(" et ")}
                </strong>
                environ {estimateMinutes(parts, counts)} min
              </>
            )}
          </p>
          <button
            type="button"
            onClick={start}
            disabled={empty}
            className="shrink-0 sm:min-w-64 inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-xl text-base font-bold bg-blue-600 text-white enabled:hover:bg-blue-700 enabled:cursor-pointer disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
          >
            <Play className="w-5 h-5" /> Commencer
          </button>
        </div>
      </section>

      <Link
        href="/examen"
        className="group flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 bg-white dark:bg-slate-900 px-4 sm:px-6 py-4"
      >
        <Timer className="w-5 h-5 shrink-0 text-blue-600 dark:text-sky-400" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
            Test au format du concours
          </span>
          <span className="block text-xs text-slate-600 dark:text-slate-400">100 questions en 2 h, en conditions réelles</span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
      </Link>
    </>
  );
}
