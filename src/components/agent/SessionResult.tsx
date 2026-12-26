"use client";

import React from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { sessionPrompt } from "@/lib/tutor";
import AiLinks from "@/components/pedagogy/AiLinks";
import ResultPie, { SLICES, type Tally } from "./ResultPie";
import type { SessionAnswer, SessionSummary } from "./SessionRun";

const LEVELS = ["Application directe", "Calculatoire", "Intermédiaire", "Type Concours"];

interface Group extends Tally {
  name: string;
  href?: string;
}

const tallyOf = (answers: SessionAnswer[]): Tally => ({
  right: answers.filter((answer) => answer.result === "right").length,
  wrong: answers.filter((answer) => answer.result === "wrong").length,
  skipped: answers.filter((answer) => answer.result === "skipped").length,
});
const totalOf = (tally: Tally) => tally.right + tally.wrong + tally.skipped;

function groupBy(answers: SessionAnswer[], keyOf: (answer: SessionAnswer) => string): Group[] {
  return [...new Set(answers.map(keyOf))].map((name) => {
    const own = answers.filter((answer) => keyOf(answer) === name);
    return { name, href: own[0].href, ...tallyOf(own) };
  });
}

function GroupList({ title, groups, linked }: { title: string; groups: Group[]; linked?: boolean }) {
  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
      <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{title}</h2>
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {groups.map((group) => (
          <li key={group.name} className="flex items-center gap-4 py-3">
            <ResultPie tally={group} size={44} />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold text-slate-900 dark:text-white">{group.name}</span>
              {linked && group.href && (
                <Link href={group.href} className="text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline">
                  Revoir la fiche
                </Link>
              )}
            </span>
            <span className="shrink-0 text-right text-sm text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-white">{group.right}</strong> / {totalOf(group)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Bilan d'une séance : camembert général, puis par chapitre et par difficulté. */
export default function SessionResult({ summary, onRestart }: { summary: SessionSummary; onRestart: () => void }) {
  const { cards, answers, errors } = summary;
  const all = tallyOf(answers);
  const total = totalOf(all);
  // Le plus faible en premier : c'est ce qu'il faut retravailler.
  const chapters = groupBy(answers, (answer) => answer.group).sort((a, b) => a.right / totalOf(a) - b.right / totalOf(b));
  const levels = groupBy(answers, (answer) => answer.difficulty).sort((a, b) => LEVELS.indexOf(a.name) - LEVELS.indexOf(b.name));

  return (
    <>
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Bilan de la séance</h1>
        {total > 0 && (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <ResultPie tally={all} size={168} />
            <div className="space-y-3">
              <p className="text-4xl font-extrabold text-slate-900 dark:text-white">
                {Math.round((100 * all.right) / total)} %
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {SLICES.filter(({ key }) => all[key] > 0).map(({ key, label, fill }) => (
                  <li key={key} className="flex items-center gap-2">
                    <svg width={12} height={12} aria-hidden>
                      <rect width={12} height={12} rx={3} className={fill} />
                    </svg>
                    {label} : <strong className="text-slate-900 dark:text-white">{all[key]}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {cards > 0 && (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {cards} carte{cards > 1 ? "s" : ""} révisée{cards > 1 ? "s" : ""}.
          </p>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Nouvelle séance
        </button>
      </section>

      {chapters.length > 0 && <GroupList title="Par chapitre" groups={chapters} linked />}
      {levels.length > 1 && <GroupList title="Par difficulté" groups={levels} />}

      {errors.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Reprendre ces erreurs avec une IA</h2>
          <AiLinks prompt={sessionPrompt(errors)} />
        </section>
      )}
    </>
  );
}
