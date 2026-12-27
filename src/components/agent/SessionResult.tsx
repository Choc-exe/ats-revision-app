"use client";

import React, { useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { formatDuration } from "@/lib/ds";
import { sessionPrompt } from "@/lib/tutor";
import AiLinks from "@/components/pedagogy/AiLinks";
import { AnswerStrip, GroupBars, Scoreboard, totalOf, type Group } from "./ResultCharts";
import type { SessionAnswer, SessionSummary } from "./SessionRun";

const LEVELS = ["Application directe", "Calculatoire", "Intermédiaire", "Type Concours"];

function groupBy(answers: SessionAnswer[], keyOf: (answer: SessionAnswer) => string): Group[] {
  return [...new Set(answers.map(keyOf))].map((name) => {
    const own = answers.filter((answer) => keyOf(answer) === name);
    const count = (result: SessionAnswer["result"]) => own.filter((answer) => answer.result === result).length;
    return { name, href: own[0].href, right: count("right"), wrong: count("wrong"), skipped: count("skipped") };
  });
}
const rateOf = (group: Group) => group.right / totalOf(group);
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** « 24 questions et 6 cartes, en 12 min. » */
function describeSession({ answers, cards, seconds }: SessionSummary): string {
  const done = [answers.length > 0 && plural(answers.length, "question"), cards > 0 && plural(cards, "carte")];
  const time = seconds < 60 ? "moins d'une minute" : formatDuration(Math.round(seconds / 60));
  return `${done.filter(Boolean).join(" et ") || "Aucune question"}, en ${time}.`;
}

/** Le point fort et ce qu'il faut reprendre. Un résultat sur une seule question ne veut rien dire : on l'ignore. */
function Advice({ groups }: { groups: Group[] }) {
  if (groups.every((group) => rateOf(group) === 1)) {
    return <p className="text-sm font-bold text-slate-900 dark:text-white">Sans faute.</p>;
  }
  const solid = groups.filter((group) => totalOf(group) > 1);
  const weak = solid[0];
  const strong = solid[solid.length - 1];
  if (solid.length < 2 || rateOf(weak) === rateOf(strong)) return null;
  const line = "text-sm text-slate-600 dark:text-slate-400";
  const score = (group: Group) => `${group.right}\u00a0sur\u00a0${totalOf(group)}`;
  return (
    <div className="space-y-1">
      <p className={line}>
        À revoir en premier{"\u00a0"}:{" "}
        <Link href={weak.href ?? "#"} className="font-bold text-blue-700 dark:text-sky-300 hover:underline">
          {weak.name}
        </Link>
        , {score(weak)}.
      </p>
      <p className={line}>
        Point fort{"\u00a0"}: <strong className="text-slate-900 dark:text-white">{strong.name}</strong>, {score(strong)}.
      </p>
    </div>
  );
}

/** Bilan d'une séance : le score, les questions dans l'ordre, puis le détail par partie et par difficulté. */
export default function SessionResult({
  summary,
  onRestart,
  groupTitle = "Par chapitre",
}: {
  summary: SessionSummary;
  onRestart: () => void;
  groupTitle?: string;
}) {
  const { answers, errors } = summary;
  const [replayed, setReplayed] = useState(false);
  // Le plus faible en premier : c'est ce qu'il faut retravailler.
  const groups = groupBy(answers, (answer) => answer.group).sort((a, b) => rateOf(a) - rateOf(b));
  const levels = groupBy(answers, (answer) => answer.difficulty)
    .sort((a, b) => LEVELS.indexOf(a.name) - LEVELS.indexOf(b.name))
    .map((level) => ({ ...level, name: level.name === "Type Concours" ? "Type concours" : level.name }));

  return (
    <>
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-6">
        <header>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Bilan de la séance</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{describeSession(summary)}</p>
        </header>
        {answers.length > 0 && (
          <>
            <Scoreboard answers={answers} onReplayed={() => setReplayed(true)}>
              <Advice groups={groups} />
            </Scoreboard>
            <AnswerStrip answers={answers} />
          </>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Nouvelle séance
        </button>
      </section>

      {answers.length > 0 && (
        <div className={`grid items-start gap-5 ${levels.length > 1 ? "md:grid-cols-2" : ""}`}>
          <GroupBars
            title={groupTitle}
            groups={groups}
            ready={replayed}
            action={({ href }) =>
              href && (
                <Link href={href} className="font-semibold text-blue-700 dark:text-sky-300 hover:underline">
                  Revoir la fiche
                </Link>
              )
            }
          />
          {levels.length > 1 && <GroupBars title="Par difficulté" groups={levels} ready={replayed} />}
        </div>
      )}

      {errors.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Reprendre ces erreurs avec une IA</h2>
          <AiLinks prompt={sessionPrompt(errors)} />
        </section>
      )}
    </>
  );
}
