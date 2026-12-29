"use client";

import React, { createContext, useContext, useId, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, FileText, MessageSquareQuote } from "lucide-react";
import { itemWord, MARKS, NO_MARK, shareOf, type SolvedPart } from "@/lib/annales-corrigees";

interface SolvedState {
  parts: SolvedPart[];
  criteria: boolean;
  marks: string;
  setMark: (index: number, mark: string) => void;
  /** Ouvre le sujet officiel à cette page. */
  showPage: (page: number) => void;
}

export const SolvedContext = createContext<SolvedState | null>(null);
/** Rang de la partie : deux exercices peuvent avoir chacun une question 1. */
const PartContext = createContext(0);

function useSolved() {
  const state = useContext(SolvedContext);
  if (!state) throw new Error("Une question de vrai sujet s'affiche dans SolvedSheet.");
  return state;
}

const decimal = (value: number) => value.toLocaleString("fr-FR");

/** Partie du sujet, avec les points déjà obtenus. */
export function Partie({ titre, groupe = "", children }: { titre: string; groupe?: string; children: React.ReactNode }) {
  const { parts, marks } = useSolved();
  const rank = parts.findIndex((part) => part.title === titre && part.group === groupe);
  const start = parts.slice(0, rank).reduce((sum, part) => sum + part.questions.length, 0);
  const own = [...marks.slice(start, start + parts[rank].questions.length)];
  const done = own.some((mark) => mark !== NO_MARK);
  return (
    <section id={`partie-${rank + 1}`} className="scroll-mt-20">
      <div className="mt-8 print:mt-4 print:break-after-avoid flex items-baseline justify-between gap-4 border-b-2 border-slate-300 dark:border-slate-600 pb-2">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {groupe && `${groupe}. `}
          {titre}
        </h2>
        {done && (
          <span className="no-print shrink-0 text-sm font-bold tabular-nums text-slate-700 dark:text-slate-300">
            {decimal(own.reduce((sum, mark) => sum + shareOf(mark), 0))} sur {own.length}
          </span>
        )}
      </div>
      <PartContext.Provider value={rank}>{children}</PartContext.Provider>
    </section>
  );
}

const MARK_STYLE: Record<string, string> = {
  "0": "text-red-700 dark:text-red-400",
  "1": "text-amber-700 dark:text-amber-400",
  "2": "text-green-700 dark:text-green-400",
};

interface QuestionProps {
  n: string;
  page: string;
  titre: string;
  /** Section du cours à revoir. */
  cours?: string;
  /** Pourquoi la question n'est plus au programme. Elle remplace `cours` : la question n'est pas notée. */
  hors?: string;
  children: React.ReactNode;
}

/** Une question : son sujet en quelques mots, puis le corrigé, l'avis du jury, le cours à revoir et les points. */
export function Question({ n, page, titre, cours = "", hors, children }: QuestionProps) {
  const { parts, criteria, marks, setMark, showPage } = useSolved();
  const word = itemWord(criteria);
  const [open, setOpen] = useState(false);
  const id = useId();
  const rank = useContext(PartContext);
  const before = parts.slice(0, rank).reduce((sum, part) => sum + part.questions.length, 0);
  const index = before + parts[rank].questions.findIndex((question) => question.label === n);
  const mark = hors ? NO_MARK : marks[index];
  return (
    <article id={hors ? undefined : `question-${index + 1}`} className="scroll-mt-20 border-b border-slate-200 dark:border-slate-800 last:border-0 print:border-0">
      <div className="flex items-center gap-1 print:break-after-avoid print:break-inside-avoid">
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={id}
            className="no-print group flex min-h-12 w-full items-center gap-3 py-2 text-left cursor-pointer"
          >
            <span
              className={`grid h-7 min-w-9 shrink-0 px-1 place-content-center rounded-lg text-sm font-bold tabular-nums ${
                hors
                  ? "border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white"
              }`}
            >
              {n}
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
              {titre}
              {hors && <span className="block text-xs text-slate-600 dark:text-slate-400">Plus au programme</span>}
            </span>
            {mark !== NO_MARK && (
              <span className={`shrink-0 text-sm font-bold ${MARK_STYLE[mark]}`}>{MARKS.find(({ value }) => value === mark)?.label}</span>
            )}
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            />
          </button>
          <span className="hidden print:block font-bold">
            {word} {n}. {titre}
            {hors && " (plus au programme)"}
          </span>
        </h3>
        <button
          type="button"
          onClick={() => showPage(Number(page))}
          aria-label={`Voir le sujet, page ${page} (${word.toLowerCase()} ${n})`}
          className="no-print inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" /> p. {page}
        </button>
      </div>
      <section id={id} className={`${open ? "" : "hidden print:block"} pb-5 print:pb-0 text-base`}>
        {children}
        {hors ? (
          <p className="no-print border-t border-slate-200 dark:border-slate-800 pt-3 text-sm text-slate-600 dark:text-slate-400">
            {hors} Cette question ne compte pas dans ta note.
          </p>
        ) : (
          <div className="no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
            <Link href={courseHref(cours)} className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline">
              <BookOpen className="h-4 w-4" /> Revoir le cours
            </Link>
            <div role="group" aria-label={`Tes points, ${word.toLowerCase()} ${n}`} className="flex items-center gap-1.5">
              <span className="mr-1 text-sm text-slate-600 dark:text-slate-400">Tes points</span>
              {MARKS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mark === value}
                  onClick={() => setMark(index, mark === value ? NO_MARK : value)}
                  className={`min-h-10 min-w-12 rounded-lg border px-2.5 text-sm font-bold cursor-pointer ${
                    mark === value
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </article>
  );
}

/** « sii/02-cinematique-solide#liaison-equivalente » → la page du cours, au bon endroit. */
export function courseHref(course: string) {
  const [chapter, section] = course.split("#");
  return `/${chapter}/cours${section ? `#${section}` : ""}`;
}

/** Ce que le jury a vu dans les copies, d'après son rapport. */
export function Jury({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 print:mb-0 print:break-inside-avoid flex gap-3 rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 px-4 py-3 print:py-2 text-[0.9375rem] print:text-[10pt] leading-relaxed print:leading-normal text-slate-700 dark:text-slate-200">
      <MessageSquareQuote className="no-print mt-1 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
      <div className="min-w-0">
        <strong className="text-amber-800 dark:text-amber-300">Le jury.</strong> {children}
      </div>
    </div>
  );
}
