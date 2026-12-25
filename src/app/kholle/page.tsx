"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Dices, Eye, EyeOff, Lightbulb, Play, Square, Timer } from "lucide-react";
import { ATS_CURRICULUM, getSubjectById } from "@/lib/curriculum";
import { KHOLLES, type KholleQuestion } from "@/lib/kholles";
import MathText from "@/components/mdx/MathText";
import { formatTime, useCountdown } from "@/components/modules/useCountdown";

/** Durées de l'oral du concours, en minutes (notice 2027). */
const TIMING = {
  standard: { prepare: 30, talk: 25 },
  anglais: { prepare: 25, talk: 20 },
};

const button =
  "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-40";
const plain = `${button} border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-blue-500`;

function Question({ item, number, open }: { item: KholleQuestion; number: number; open: boolean }) {
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  useEffect(() => setShowSolution(open), [open]);
  return (
    <li className="border-t border-slate-200 dark:border-slate-800 py-4 first:border-0 space-y-3">
      <div className="math-flow text-sm sm:text-base text-slate-900 dark:text-white leading-relaxed">
        <strong className="mr-1">{number}.</strong>
        <MathText text={item.prompt} />
      </div>
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {item.hint && (
          <button
            type="button"
            onClick={() => setShowHint(!showHint)}
            className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" /> {showHint ? "Cacher l'indice" : "Indice"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowSolution(!showSolution)}
          className="inline-flex items-center gap-1 text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
        >
          {showSolution ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showSolution ? "Cacher le corrigé" : "Corrigé"}
        </button>
      </div>
      {showHint && item.hint && (
        <div className="math-flow rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <MathText text={item.hint} />
        </div>
      )}
      {showSolution && (
        <div className="math-flow rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 sm:p-4 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
          <MathText text={item.solution} />
        </div>
      )}
    </li>
  );
}

export default function KhollePage() {
  const [subject, setSubject] = useState("all");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<string[]>([]);
  const [allOpen, setAllOpen] = useState(false);
  const [phase, setPhase] = useState<"prepare" | "talk" | null>(null);
  const [message, setMessage] = useState("");

  const countdown = useCountdown(() => {
    setMessage(phase === "prepare" ? "Fin de la préparation : passe à l'oral." : "Fin du passage.");
    setPhase(null);
  });

  const pool = useMemo(() => KHOLLES.filter((k) => subject === "all" || k.subjectId === subject), [subject]);
  const kholle = KHOLLES.find((k) => k.id === currentId);
  const timing = kholle?.subjectId === "anglais" ? TIMING.anglais : TIMING.standard;
  const subjects = ATS_CURRICULUM.filter((s) => KHOLLES.some((k) => k.subjectId === s.id));

  const open = (id: string) => {
    setCurrentId(id);
    setAllOpen(false);
    setMessage("");
    setPhase(null);
    countdown.stop();
  };

  /** Tire au hasard parmi les sujets pas encore vus ; quand tous sont passés, on recommence. */
  const draw = () => {
    let fresh = pool.filter((k) => !drawn.includes(k.id));
    if (fresh.length === 0) fresh = pool.filter((k) => k.id !== currentId);
    if (fresh.length === 0) fresh = pool;
    const next = fresh[Math.floor(Math.random() * fresh.length)];
    setDrawn((ids) => (pool.every((k) => ids.includes(k.id)) ? [next.id] : [...ids, next.id]));
    open(next.id);
  };

  const launch = (name: "prepare" | "talk") => {
    setPhase(name);
    setMessage("");
    countdown.start(timing[name] * 60);
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Khôlles</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Format de l&apos;oral du concours en maths, physique et SII : 30 min de préparation, 25 min de passage. En
          anglais : 25 min puis 20 min.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Matière"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-base text-slate-900 dark:text-white"
        >
          <option value="all">Toutes les matières</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.shortTitle}
            </option>
          ))}
        </select>
        <button type="button" onClick={draw} className={`${button} bg-blue-600 hover:bg-blue-700 text-white`}>
          <Dices className="w-4 h-4" /> Tirer un sujet au hasard
        </button>
      </div>

      {message && (
        <p role="alert" className="rounded-xl bg-red-600 text-white font-bold px-4 py-3 text-sm">
          {message}
        </p>
      )}

      {kholle ? (
        <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {getSubjectById(kholle.subjectId)?.shortTitle}
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{kholle.title}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {countdown.running ? (
              <>
                <span className="inline-flex items-center gap-2 font-mono text-xl font-bold text-slate-900 dark:text-white">
                  <Timer className="w-5 h-5 text-blue-600" /> {formatTime(countdown.remaining)}
                </span>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  {phase === "prepare" ? "Préparation" : "Passage"}
                </span>
                <button type="button" onClick={countdown.stop} className={plain}>
                  <Square className="w-4 h-4" /> Arrêter
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => launch("prepare")} className={plain}>
                  <Play className="w-4 h-4" /> Préparation, {timing.prepare} min
                </button>
                <button type="button" onClick={() => launch("talk")} className={plain}>
                  <Play className="w-4 h-4" /> Passage, {timing.talk} min
                </button>
              </>
            )}
            <button type="button" onClick={() => setAllOpen(!allOpen)} className={plain}>
              {allOpen ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {allOpen ? "Cacher les corrigés" : "Tous les corrigés"}
            </button>
          </div>

          {kholle.exercises.map((exercise, index) => (
            <section key={`${kholle.id}-${index}`}>
              <h3 className="font-bold text-slate-900 dark:text-white mb-2">{exercise.title}</h3>
              {exercise.context && (
                <div className="math-flow text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed mb-2">
                  <MathText text={exercise.context} />
                </div>
              )}
              <ol>
                {exercise.questions.map((item, i) => (
                  <Question key={`${kholle.id}-${index}-${i}`} item={item} number={i + 1} open={allOpen} />
                ))}
              </ol>
            </section>
          ))}

          <Link
            href={`/${kholle.subjectId}/${kholle.chapterId}/synthese`}
            className="inline-block text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline"
          >
            Revoir la fiche du chapitre
          </Link>
        </article>
      ) : null}

      <section>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
          Choisir un sujet ({pool.length})
        </h2>
        <ul className="grid sm:grid-cols-2 gap-2">
          {pool.map((k) => (
            <li key={k.id}>
              <button
                type="button"
                onClick={() => {
                  open(k.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`w-full text-left rounded-xl border px-4 py-3 text-sm cursor-pointer ${
                  k.id === currentId
                    ? "border-blue-500 bg-blue-50 dark:bg-sky-950/50"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500"
                }`}
              >
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {getSubjectById(k.subjectId)?.shortTitle}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">{k.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
