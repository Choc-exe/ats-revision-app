"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Languages, Play } from "lucide-react";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { drawForSelection } from "@/lib/dynamic-qcm";
import { prepareQuestion } from "@/lib/qcm";
import { orderBank } from "@/lib/priority";
import { shuffleArray } from "@/lib/text";
import type { QcmBankItem } from "@/types/pedagogy";
import type { ExamItem, ExamSettings } from "./types";

interface ExamSetupProps {
  bank: QcmBankItem[];
  englishBank: QcmBankItem[];
  onStart: (items: ExamItem[], settings: ExamSettings) => void;
}

const ENGLISH_COUNT = 100;
const field =
  "w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-base text-slate-900 dark:text-white";

export default function ExamSetup({ bank, englishBank, onStart }: ExamSetupProps) {
  const allKeys = useMemo(
    (): string[] => ATS_CURRICULUM.flatMap((s) => s.chapters.map((c) => `${s.id}/${c.id}`)),
    []
  );
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(allKeys.filter((key) => key.startsWith("mathematiques/") || key.startsWith("physique-chimie/")))
  );
  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState(15);
  const [negative, setNegative] = useState(false);
  const [immediate, setImmediate] = useState(false);

  const available = bank.filter((item) => selected.has(`${item.subjectId}/${item.chapterId}`));

  const toggle = (keys: string[]) => {
    const next = new Set(selected);
    const every = keys.every((key) => next.has(key));
    keys.forEach((key) => (every ? next.delete(key) : next.add(key)));
    setSelected(next);
  };

  const startTest = () => {
    const titles = new Map<string, { subject: string; chapter: string }>(
      ATS_CURRICULUM.flatMap((s) =>
        s.chapters.map((c) => [`${s.id}/${c.id}`, { subject: s.shortTitle, chapter: `${c.number}. ${c.title}` }] as const)
      )
    );
    // Un quart de questions à valeurs aléatoires, le reste dans la banque ; on complète s'il en manque.
    const fixed = orderBank(available).slice(0, Math.ceil(count * 0.75));
    const random: QcmBankItem[] = drawForSelection(selected, count - fixed.length).map((item) => ({
      ...item,
      subjectTitle: titles.get(`${item.subjectId}/${item.chapterId}`)?.subject ?? "",
      chapterTitle: titles.get(`${item.subjectId}/${item.chapterId}`)?.chapter ?? "",
    }));
    let picked = [...fixed, ...random];
    if (picked.length < count) {
      const used = new Set(picked.map((item) => item.question.id));
      picked = [...picked, ...orderBank(available.filter((i) => !used.has(i.question.id))).slice(0, count - picked.length)];
    }
    onStart(
      shuffleArray(picked).map((item) => ({ ...item, question: prepareQuestion(item.question) })),
      { minutes, negative, immediate, label: "Test chronométré" }
    );
  };

  /** Format du concours : grammaire et vocabulaire, puis compréhension d'articles, 100 questions en 2 h. */
  const startEnglish = () => {
    const reading = englishBank.filter((item) => item.question.context);
    const language = englishBank.filter((item) => !item.question.context);
    const items = [...shuffleArray(orderBank(language).slice(0, ENGLISH_COUNT - reading.length)), ...reading];
    onStart(
      items.map((item) => ({ ...item, question: prepareQuestion(item.question) })),
      { minutes: 120, negative: false, immediate: false, label: "Anglais, format concours" }
    );
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Languages className="w-5 h-5 text-blue-600 dark:text-sky-400" /> Anglais, format concours
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {Math.min(ENGLISH_COUNT, englishBank.length)} questions en 2 h : grammaire, vocabulaire et articles. Au
            concours, l&apos;écrit d&apos;anglais est le seul QCM.
          </p>
        </div>
        <button
          type="button"
          onClick={startEnglish}
          className="px-5 py-2.5 rounded-xl text-sm font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
        >
          Commencer
        </button>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Test par chapitre</h2>

        <div className="space-y-2">
          {ATS_CURRICULUM.map((subject) => {
            const keys = subject.chapters.map((c) => `${subject.id}/${c.id}`);
            const chosen = keys.filter((key) => selected.has(key)).length;
            const isOpen = openSubject === subject.id;
            return (
              <div key={subject.id} className="rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <input
                    id={`s-${subject.id}`}
                    type="checkbox"
                    checked={chosen === keys.length}
                    ref={(node) => {
                      if (node) node.indeterminate = chosen > 0 && chosen < keys.length;
                    }}
                    onChange={() => toggle(keys)}
                    className="w-5 h-5 accent-blue-600"
                  />
                  <label htmlFor={`s-${subject.id}`} className="flex-1 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer">
                    {subject.shortTitle}
                  </label>
                  <button
                    type="button"
                    onClick={() => setOpenSubject(isOpen ? null : subject.id)}
                    aria-expanded={isOpen}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400 cursor-pointer"
                  >
                    {chosen} / {keys.length} chapitres
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>
                {isOpen && (
                  <ul className="border-t border-slate-200 dark:border-slate-700 px-3 py-2 grid sm:grid-cols-2 gap-x-4">
                    {subject.chapters.map((chapter) => {
                      const key = `${subject.id}/${chapter.id}`;
                      return (
                        <li key={key}>
                          <label className="flex items-start gap-3 py-1.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selected.has(key)}
                              onChange={() => toggle([key])}
                              className="w-5 h-5 accent-blue-600 shrink-0"
                            />
                            {chapter.number}. {chapter.title}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 space-y-1">
            <span>Nombre de questions</span>
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className={field}>
              {[5, 10, 15, 20, 30].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 space-y-1">
            <span>Durée</span>
            <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={field}>
              {[5, 10, 15, 30, 45, 60].map((n) => (
                <option key={n} value={n}>
                  {n} min
                </option>
              ))}
              <option value={0}>Sans limite</option>
            </select>
          </label>
        </div>

        <div className="space-y-2 text-sm text-slate-800 dark:text-slate-200">
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={immediate} onChange={() => setImmediate(!immediate)} className="w-5 h-5 accent-blue-600" />
            Voir le corrigé après chaque question
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={negative} onChange={() => setNegative(!negative)} className="w-5 h-5 accent-blue-600" />
            Retirer un tiers de point par mauvaise réponse
          </label>
        </div>

        <button
          type="button"
          onClick={startTest}
          disabled={available.length === 0}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
        >
          <Play className="w-4 h-4" /> Commencer
        </button>
      </section>
    </div>
  );
}
