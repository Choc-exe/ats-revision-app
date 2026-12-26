"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import type { SessionBlock } from "@/lib/agent";
import {
  buildEnglishSession,
  ENGLISH_PARTS,
  partOfCard,
  partOfQuestion,
  splitCounts,
  type EnglishData,
  type EnglishPart,
} from "@/lib/english";

const LENGTHS = [10, 20, 30, 50];
const CHOICE_KEY = "ats-english-choice-v1";
const ALL = ENGLISH_PARTS.map((part) => part.id);

interface EnglishSetupProps {
  data: EnglishData;
  onStart: (blocks: SessionBlock[], minutes: number) => void;
}

export default function EnglishSetup({ data, onStart }: EnglishSetupProps) {
  const [parts, setParts] = useState<Set<EnglishPart>>(() => new Set(ALL));
  const [total, setTotal] = useState(20);
  const [qcmShare, setQcmShare] = useState(70);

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

  const sizes = useMemo(
    () =>
      ENGLISH_PARTS.map(({ id, label }) => ({
        id,
        label,
        qcm: data.bank.filter((item) => partOfQuestion(item) === id).length,
        cards: data.cards.filter((card) => partOfCard(card) === id).length,
      })),
    [data]
  );
  const counts = splitCounts(data, parts, total, qcmShare);
  const wanted = Math.round((total * qcmShare) / 100);

  const toggle = (id: EnglishPart) => {
    const next = new Set(parts);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (next.size > 0) setParts(next);
  };

  const start = () => {
    try {
      localStorage.setItem(CHOICE_KEY, JSON.stringify({ parts: [...parts], total, qcmShare }));
    } catch {
      // Stockage bloqué : la séance démarre quand même.
    }
    const { blocks, minutes } = buildEnglishSession(data, { parts, total, qcmShare });
    onStart(blocks, minutes);
  };

  const chip = (active: boolean) =>
    `px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
      active
        ? "bg-blue-600 border-blue-600 text-white"
        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-blue-500"
    }`;
  const title = "text-sm font-bold text-slate-900 dark:text-white";

  return (
    <>
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-6">
        <div className="space-y-2">
          <h2 className={title}>Que veux-tu travailler ?</h2>
          <div className="grid grid-cols-2 gap-2">
            {sizes.map(({ id, label, qcm, cards }) => (
              <button key={id} type="button" aria-pressed={parts.has(id)} onClick={() => toggle(id)} className={`${chip(parts.has(id))} text-left`}>
                {label}
                <span className="block text-xs font-medium opacity-90">
                  {qcm} QCM{cards > 0 && `, ${cards} cartes`}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h2 className={title}>Longueur de la séance</h2>
          <div className="flex flex-wrap gap-2">
            {LENGTHS.map((value) => (
              <button key={value} type="button" aria-pressed={total === value} onClick={() => setTotal(value)} className={chip(total === value)}>
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="part-qcm" className={`${title} block`}>
            Proportion de QCM et de cartes
          </label>
          <input
            id="part-qcm"
            type="range"
            min={0}
            max={100}
            step={10}
            value={qcmShare}
            onChange={(event) => setQcmShare(Number(event.target.value))}
            aria-valuetext={`${qcmShare} % de QCM, ${100 - qcmShare} % de cartes`}
            className="w-full h-8 accent-blue-600 cursor-pointer"
          />
          <div className="flex justify-between text-sm text-slate-700 dark:text-slate-300">
            <span>
              <strong className="text-slate-900 dark:text-white">{counts.qcm}</strong> QCM
            </span>
            <span>
              <strong className="text-slate-900 dark:text-white">{counts.cards}</strong> carte{counts.cards > 1 ? "s" : ""}
            </span>
          </div>
          {counts.qcm !== wanted && (
            <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
              Il n&apos;y a pas assez {counts.qcm > wanted ? "de cartes" : "de QCM"} dans ce choix : la séance est complétée avec{" "}
              {counts.qcm > wanted ? "des QCM" : "des cartes"}.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={start}
          className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-base font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <Play className="w-5 h-5" /> Commencer
        </button>
      </section>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Pour t&apos;entraîner en conditions réelles, 100 questions en 2 h :{" "}
        <Link href="/examen" className="font-semibold text-blue-700 dark:text-sky-300 hover:underline">
          test au format du concours
        </Link>
        .
      </p>
    </>
  );
}
