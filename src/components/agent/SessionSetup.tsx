"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { getSession } from "@/lib/concours";
import { buildDiagnostic, buildSession, chapterStates, weeklyPace, type AgentData, type SessionBlock } from "@/lib/agent";
import { getSessions, type SessionRecord } from "@/lib/srs-storage";
import ProfileCard from "@/components/home/ProfileCard";

const DURATIONS = [10, 20, 40, 60];
const ALL = ATS_CURRICULUM.map((subject) => subject.id as string);
const CHOICE_KEY = "ats-agent-v1";
const WEEK = 7 * 24 * 60 * 60 * 1000;

interface SessionSetupProps {
  data: AgentData;
  onStart: (blocks: SessionBlock[], minutes: number) => void;
}

export default function SessionSetup({ data, onStart }: SessionSetupProps) {
  const [minutes, setMinutes] = useState(20);
  const [subjects, setSubjects] = useState<Set<string>>(() => new Set(ALL));
  const [draw, setDraw] = useState(0);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);

  // Le temps et les matières choisis la dernière fois sont repris.
  useEffect(() => {
    setSessions(getSessions());
    try {
      const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? "{}");
      if (DURATIONS.includes(saved.minutes)) setMinutes(saved.minutes);
      const known = (Array.isArray(saved.subjects) ? saved.subjects : []).filter((id: string) => ALL.includes(id));
      if (known.length > 0) setSubjects(new Set(known));
    } catch {
      // Choix illisible : on garde les réglages de départ.
    }
  }, []);

  const states = useMemo(() => chapterStates(data, new Set(ALL)), [data]);
  const isNew = states.every((state) => !state.started);
  // « draw » relance le tirage des questions.
  const blocks = useMemo(
    () => (isNew ? buildDiagnostic(data, subjects) : buildSession(data, { minutes, subjects })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, isNew, minutes, subjects, draw]
  );
  const pace = weeklyPace(states, getSession(data.profile.session));
  const recent = sessions.filter((session) => session.date > Date.now() - WEEK).length;
  const total = blocks.reduce((sum, block) => sum + block.minutes, 0);

  const toggle = (id: string) => {
    const next = new Set(subjects);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (next.size > 0) setSubjects(next);
  };
  const start = (chosen: SessionBlock[], length: number) => {
    try {
      localStorage.setItem(CHOICE_KEY, JSON.stringify({ minutes, subjects: [...subjects] }));
    } catch {
      // Stockage bloqué : la séance démarre quand même.
    }
    onStart(chosen, length);
  };

  const chip = (active: boolean) =>
    `px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
      active
        ? "bg-blue-600 border-blue-600 text-white"
        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-blue-500"
    }`;
  const panel = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6";

  return (
    <>
      <ProfileCard />
      <section className={`${panel} space-y-4`}>
        {!isNew && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Combien de temps as-tu ?</h2>
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((value) => (
                <button key={value} type="button" aria-pressed={minutes === value} onClick={() => setMinutes(value)} className={chip(minutes === value)}>
                  {value} min
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Matières</h2>
          <div className="flex flex-wrap gap-2">
            {ATS_CURRICULUM.map((subject) => (
              <button
                key={subject.id}
                type="button"
                aria-pressed={subjects.has(subject.id)}
                onClick={() => toggle(subject.id)}
                className={chip(subjects.has(subject.id))}
              >
                {subject.shortTitle}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={`${panel} space-y-4`} aria-label="Séance proposée">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {isNew ? "Première séance" : "Ta séance"}, environ {total} min
          </h2>
          <button
            type="button"
            onClick={() => setDraw((n) => n + 1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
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
        <button
          type="button"
          onClick={() => start(blocks, isNew ? total : minutes)}
          className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-base font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          <Play className="w-5 h-5" /> Commencer
        </button>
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
    </>
  );
}
