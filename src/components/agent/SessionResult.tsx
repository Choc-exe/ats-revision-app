"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { sessionPrompt } from "@/lib/tutor";
import { getSrsRecords } from "@/lib/srs-storage";
import AiLinks from "@/components/pedagogy/AiLinks";
import type { SessionSummary } from "./SessionRun";

const DAY = 24 * 60 * 60 * 1000;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export default function SessionResult({ summary, onRestart }: { summary: SessionSummary; onRestart: () => void }) {
  const { cards, right, questions, errors, seconds } = summary;
  const chapters = [...new Map(errors.map((e) => [`${e.subjectId}/${e.chapterId}`, e])).values()];
  const tomorrow = useMemo(
    () => Object.values(getSrsRecords()).filter((record) => record.dueTimestamp <= Date.now() + DAY).length,
    []
  );
  const panel = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6";

  return (
    <>
      <section className={`${panel} text-center space-y-3`}>
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Séance terminée</h1>
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {[
            questions > 0 && `${right} bonne${right > 1 ? "s" : ""} réponse${right > 1 ? "s" : ""} sur ${questions}`,
            cards > 0 && plural(cards, "carte"),
            `${Math.max(1, Math.round(seconds / 60))} min`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {tomorrow > 0
            ? `Prochaine séance demain : ${plural(tomorrow, "carte")} à revoir${errors.length > 0 ? ", et tes erreurs d'aujourd'hui" : ""}.`
            : errors.length > 0
              ? "Prochaine séance demain : tu reprendras tes erreurs d'aujourd'hui."
              : "Reviens demain : une séance courte chaque jour vaut mieux qu'une longue le dimanche."}
        </p>
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Préparer une autre séance
        </button>
      </section>

      {errors.length > 0 && (
        <section className={`${panel} space-y-4`}>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">À relire</h2>
            <ul className="mt-2 space-y-1.5">
              {chapters.map((error) => {
                const own = errors.filter((e) => e.subjectId === error.subjectId && e.chapterId === error.chapterId);
                const fixed = own.filter((e) => e.fixed).length;
                return (
                  <li key={error.chapter} className="text-sm text-slate-700 dark:text-slate-300">
                    <Link
                      href={`/${error.subjectId}/${error.chapterId}/synthese`}
                      className="font-semibold text-blue-700 dark:text-sky-300 hover:underline"
                    >
                      {error.chapter}
                    </Link>{" "}
                    : {plural(own.length, "erreur")}
                    {fixed > 0 && `, dont ${fixed} corrigée${fixed > 1 ? "s" : ""} au deuxième essai`}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Reprendre ces erreurs avec une IA</h2>
            <AiLinks prompt={sessionPrompt(errors)} />
          </div>
        </section>
      )}
    </>
  );
}
