"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import { getSession } from "@/lib/concours";
import { chapterStates, isBeginner, sessionFor, weeklyPace, type AgentData, type SessionBlock } from "@/lib/agent";
import { chapterKey, getSessions, type SessionRecord } from "@/lib/srs-storage";
import { DURATIONS, readChoice, saveChoice, type AgentChoice, type ProgramMode } from "@/lib/agent-choice";
import ProfileCard from "@/components/home/ProfileCard";
import ProgramChoice from "./ProgramChoice";

const WEEK = 7 * 24 * 60 * 60 * 1000;

interface SessionSetupProps {
  data: AgentData;
  onStart: (mode: ProgramMode, blocks: SessionBlock[]) => void;
}

export default function SessionSetup({ data, onStart }: SessionSetupProps) {
  const [choice, setChoice] = useState<AgentChoice>({ minutes: 20, chapters: [] });
  const [draw, setDraw] = useState(0);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);

  // Le programme et le temps choisis la dernière fois sont repris.
  useEffect(() => {
    setSessions(getSessions());
    setChoice(readChoice());
  }, []);

  const session = getSession(data.profile.session);
  const states = useMemo(() => chapterStates(data), [data]);
  const beginner = isBeginner(states);
  const levels = useMemo(
    () => new Map(states.filter((state) => state.started).map((state) => [chapterKey(state.subjectId, state.chapterId), state.level])),
    [states]
  );
  // « draw » relance le tirage des questions.
  const { mode, blocks } = useMemo(
    () => sessionFor(data, choice),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, choice, draw]
  );
  const pace = weeklyPace(states, session);
  const recent = sessions.filter((session) => session.date > Date.now() - WEEK).length;
  const total = blocks.reduce((sum, block) => sum + block.minutes, 0);

  const change = (next: AgentChoice) => {
    setChoice(next);
    saveChoice(next);
  };

  const items = blocks.flatMap((block) => block.items);
  const cards = items.filter((item) => item.kind === "card").length;
  const questions = items.filter((item) => item.kind === "question").length;
  const content = [
    questions > 0 && `${questions} question${questions > 1 ? "s" : ""}`,
    cards > 0 && `${cards} carte${cards > 1 ? "s" : ""}`,
  ].filter(Boolean);

  const title = "text-sm font-bold text-slate-900 dark:text-white";
  const line = "border-t border-slate-200 dark:border-slate-800";

  return (
    <>
      <section aria-label="Réglages de la séance" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="p-4 sm:p-6 space-y-3">
          <h2 className={title}>Que veux-tu travailler ?</h2>
          <ProgramChoice choice={choice} onChange={change} beginner={beginner} session={session.year} levels={levels} />
        </div>

        {mode !== "check" && (
          <div className={`${line} p-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}>
            <h2 className={title}>Combien de temps as-tu ?</h2>
            <div role="group" aria-label="Durée de la séance" className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
              {DURATIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={choice.minutes === value}
                  onClick={() => change({ ...choice, minutes: value })}
                  className={`rounded-lg px-1.5 sm:px-4 py-2 text-sm font-bold tabular-nums whitespace-nowrap cursor-pointer ${
                    choice.minutes === value
                      ? "bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-300"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {value} min
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={`${line} p-4 sm:p-6 space-y-4`}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={title}>Au programme</h2>
            <button
              type="button"
              onClick={() => setDraw((n) => n + 1)}
              className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Autres questions
            </button>
          </div>
          <ol className="space-y-3">
            {blocks.map((block, index) => (
              <li key={index} className="flex gap-3">
                <span className="w-7 h-7 shrink-0 rounded-full bg-blue-50 dark:bg-sky-950 text-blue-700 dark:text-sky-300 text-sm font-bold flex items-center justify-center">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3 text-sm font-bold text-slate-900 dark:text-white">
                    {block.title}
                    <span className="shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400">{block.minutes} min</span>
                  </span>
                  <span className="block text-sm text-slate-600 dark:text-slate-400">{block.reason}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Sur téléphone, le résumé et le bouton restent en bas de l'écran. */}
        <div
          className={`${line} sticky bottom-0 sm:static z-10 rounded-b-2xl bg-white dark:bg-slate-900 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 flex items-center justify-between gap-4 sm:gap-6`}
        >
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <strong className="block text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Environ {total} min</strong>
            {content.join(" et ")}
          </p>
          <button
            type="button"
            onClick={() => onStart(mode, blocks)}
            className="shrink-0 sm:min-w-64 inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-xl text-base font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            <Play className="w-5 h-5" /> Commencer
          </button>
        </div>
      </section>

      {pace.weeks > 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {pace.remaining === 0
            ? pace.ahead
              ? "Tout le premier semestre est à 60 % ou plus. Tu peux avancer sur le second."
              : "Tous les chapitres sont à 60 % ou plus. Passe aux devoirs et aux annales."
            : `${pace.ahead ? "Objectif avant la rentrée : le premier semestre. " : ""}${pace.remaining} chapitre${pace.remaining > 1 ? "s" : ""} sur ${pace.total} ${pace.remaining > 1 ? "sont" : "est"} sous 60 %. Pour y arriver ${pace.ahead ? "à temps" : "avant l'écrit"} : environ ${pace.perWeek} par semaine pendant ${pace.weeks} semaine${pace.weeks > 1 ? "s" : ""}.`}
          {recent > 0 && ` Cette semaine : ${recent} séance${recent > 1 ? "s" : ""}.`}
        </p>
      )}
      <ProfileCard />
    </>
  );
}
