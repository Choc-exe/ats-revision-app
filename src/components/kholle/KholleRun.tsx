"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Dices, Eye, Pause, Play } from "lucide-react";
import PrintPdfButton from "@/components/mdx/PrintPdfButton";
import { useCountdown } from "@/components/modules/useCountdown";
import { NEW_RUN, saveKholle, type RunState } from "@/lib/kholle-choice";
import {
  ENGLISH_CRITERIA,
  exerciseScore,
  oralKey,
  PART_LABELS,
  REPLACE_PENALTY,
  type OralExercise,
  type OralFormat,
  type OralSummary,
} from "@/lib/kholles";
import { addPhrase, fixWords, splitAtNext } from "@/lib/spoken-text";
import { saveDsRecord } from "@/lib/srs-storage";
import { subjectStyle } from "@/lib/subject-style";
import { Listening, VoiceChoice } from "./Answer";
import ExerciseCard, { questionKey, type ExerciseCardProps } from "./ExerciseCard";
import KholleResult from "./KholleResult";
import OralTimeline from "./OralTimeline";
import Reel from "./Reel";
import { BEFORE, useSpeech, type Speech } from "./useSpeech";

interface KholleRunProps {
  oral: OralFormat;
  exercises: OralExercise[];
  /** Vrai juste après un tirage : les titres défilent avant de s'arrêter. */
  drawn: boolean;
  /** Titres qui passent pendant le défilement. */
  pool: OralSummary[];
  /** Oral déjà commencé, à reprendre. */
  saved?: RunState;
  onExit: () => void;
  onDraw: () => void;
  /** Change un exercice pendant la préparation, comme au concours de maths. */
  onReplace?: (index: number) => void;
}

const START = { prepare: "Commencer la préparation", talk: "Passer au tableau", interview: "Passer à l'entretien" };

/** Quelques titres de la même moitié du programme, puis celui qui a été tiré. */
function reelTitles(exercise: OralExercise, pool: OralSummary[]): string[] {
  const others = pool.filter((item) => item.part === exercise.part && item.id !== exercise.id).map((item) => item.title);
  const mixed = others.sort(() => Math.random() - 0.5).slice(0, 7);
  return [...mixed, ...mixed, exercise.title];
}

/** Réglage du micro, avant l'oral ou pendant le passage. */
function MicroSetup({ speech, children }: { speech: Speech; children: React.ReactNode }) {
  const ready = speech.place === "online" || (speech.place === "local" && speech.downloaded);
  return (
    <div className="no-print space-y-3 text-sm leading-snug text-slate-700 dark:text-slate-300">
      <p>
        {children}{" "}
        {ready && (speech.place === "local" ? "Micro : le son reste sur ton appareil. " : "Micro : le son passe par internet. ")}
        {speech.places.length > 0 && speech.asking !== BEFORE && !speech.target && (
          <button type="button" onClick={() => speech.ask(BEFORE)} className="font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
            {ready ? "Changer" : "Préparer le micro"}
          </button>
        )}
      </p>
      {speech.asking === BEFORE && <VoiceChoice speech={speech} />}
      {speech.error?.key === BEFORE && (
        <p role="alert" className="font-semibold text-red-700 dark:text-red-300">
          {speech.error.text}
        </p>
      )}
    </div>
  );
}

/** Un oral blanc : préparation, passage au tableau, puis correction et note. */
export default function KholleRun({ oral, exercises, drawn, pool, saved, onExit, onDraw, onReplace }: KholleRunProps) {
  const [state, setState] = useState<RunState>(saved ?? NEW_RUN);
  const [rolled, setRolled] = useState(!drawn);
  const { remaining, running, start, stop } = useCountdown();
  const top = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const english = oral.id === "anglais";

  const { step, hints, asked, shares, answers, replaced } = state;
  const phase = oral.phases[step];
  const correcting = step >= oral.phases.length;
  const paused = Boolean(phase) && !running && remaining > 0;
  const over = Boolean(phase) && !running && remaining === 0;
  const change = (next: Partial<RunState>) => setState((current) => ({ ...current, ...next }));

  // Page rouverte pendant l'oral : le chrono reprend au bon endroit.
  useEffect(() => {
    if (!saved || !oral.phases[saved.step]) return;
    const left = saved.end ? Math.ceil((saved.end - Date.now()) / 1000) : saved.left;
    if (left <= 0) return;
    start(left);
    if (!saved.end) stop();
    // Seulement à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ids = exercises.map((exercise) => exercise.id).join();
  // L'écran du téléphone reste allumé tant que le chrono tourne.
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let left = false;
    navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        if (left) sentinel.release();
        else lock = sentinel;
      })
      .catch(() => {
        // Refusé (batterie faible, onglet caché) : le chrono reste juste.
      });
    return () => {
      left = true;
      lock?.release();
    };
  }, [running]);

  const go = (next: number) => {
    stop();
    speech.stop();
    change({ step: next, oral: state.oral || next < oral.phases.length });
    if (oral.phases[next]) start(oral.phases[next].minutes * 60);
    top.current?.scrollIntoView({ block: "start" });
  };

  const keys = exercises.map((exercise) => ({
    exercise,
    questions: exercise.questions.map((_, index) => questionKey(exercise.id, "q", index)),
    asks: exercise.asks.map((_, index) => questionKey(exercise.id, "a", index)),
  }));

  // ---------------------------------------------------------------- Réponses et micro
  /** Questions auxquelles l'élève répond, dans l'ordre. En anglais, celles du jury attendent l'entretien. */
  const speakable = keys.flatMap(({ questions, asks }) => {
    if (phase?.id === "interview") return asks;
    if (phase?.id !== "talk") return [];
    return english ? questions : [...questions, ...asks];
  });
  /** Écoute la question d'après, et fait parler l'examinateur si c'est son tour. Après la dernière, le micro s'arrête. */
  const listenAfter = (key: string): string | undefined => {
    const following = speakable[speakable.indexOf(key) + 1];
    if (!following) {
      speech.stop();
      return undefined;
    }
    const owner = keys.find(({ asks }) => asks.includes(following));
    if (owner) {
      const { id } = owner.exercise;
      const rank = owner.asks.indexOf(following) + 1;
      setState((now) => ({ ...now, asked: { ...now.asked, [id]: Math.max(rank, now.asked[id] ?? 0) } }));
    }
    speech.speak(following);
    return following;
  };
  const speech: Speech = useSpeech(english ? "en" : "fr", state.oral && !correcting, (start, text) => {
    let key: string | undefined = start;
    splitAtNext(english ? text : fixWords(text)).forEach((part, index) => {
      if (index > 0 && key) key = listenAfter(key);
      const place = key;
      if (place && part) setState((now) => ({ ...now, answers: { ...now.answers, [place]: addPhrase(now.answers[place], part) } }));
    });
  });
  // La question écoutée reste visible : au tableau, l'élève est loin de la souris.
  const spot = speech.asking ?? speech.target;
  useEffect(() => {
    if (spot) document.querySelector(`[data-answer="${spot}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [spot]);
  /** Question à reprendre quand le chrono repart. */
  const interrupted = useRef<string | null>(null);
  const togglePause = () => {
    if (paused) {
      start(remaining);
      if (interrupted.current) speech.speak(interrupted.current);
      interrupted.current = null;
    } else {
      stop();
      interrupted.current = speech.target;
      speech.stop();
    }
  };

  // ---------------------------------------------------------------- Note
  const toGrade = english ? ENGLISH_CRITERIA.map(({ id }) => id) : keys.flatMap(({ questions, asks }) => [...questions, ...asks]);
  const graded = toGrade.filter((key) => shares[key] !== undefined).length;
  const complete = correcting && graded === toGrade.length;
  const points = (list: string[]) => list.map((key) => shares[key] ?? 0);
  const scores = keys.map(({ questions, asks }) =>
    english ? points(toGrade).reduce((sum, value) => sum + value, 0) : exerciseScore(points(questions), points(asks))
  );
  const average = scores.reduce((sum, value) => sum + value, 0) / scores.length;

  const gradedShares = complete ? JSON.stringify(shares) : "";
  useEffect(() => {
    if (!gradedShares) return;
    keys.forEach(({ exercise, questions }, index) =>
      saveDsRecord(oralKey(exercise.id), {
        score: Math.round(scores[index] * 10) / 10,
        max: 20,
        date: Date.now(),
        missed: english ? [] : questions.flatMap((key, rank) => ((shares[key] ?? 0) < 1 ? [`Question ${rank + 1}`] : [])),
      })
    );
    result.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Une note changée après coup est enregistrée de nouveau.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradedShares]);

  // L'oral en cours est gardé sur l'appareil jusqu'à la note : on peut fermer la page et le reprendre.
  useEffect(() => {
    if (!state.oral) return;
    const end = running ? Date.now() + remaining * 1000 : null;
    saveKholle({ run: complete ? undefined : { ids: ids.split(","), state: { ...state, end, left: remaining } } });
    // « remaining » change chaque seconde ; l'heure de fin, elle, ne change qu'au départ et à la pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete, ids, running, state]);

  // ---------------------------------------------------------------- Affichage
  const titles = useMemo(
    () => (drawn ? exercises.map((exercise) => reelTitles(exercise, pool)) : []),
    // Les titres sont tirés une seule fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids]
  );
  let mode: ExerciseCardProps["mode"] = "ready";
  if (correcting) mode = "correct";
  // En anglais, les questions du jury n'arrivent qu'à l'entretien.
  else if (phase) mode = phase.id === "interview" || (phase.id === "talk" && !english) ? "talk" : "search";

  const plain =
    "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100 hover:border-blue-500 cursor-pointer";
  const main = "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-3 text-sm font-bold text-white cursor-pointer";
  const next = oral.phases[step + 1];

  return (
    <div ref={top} className="scroll-mt-20 space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="no-print inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Khôlles
          </button>
          <h1 className="mt-0.5 text-2xl font-extrabold text-slate-900 dark:text-white">{oral.title}</h1>
        </div>
        {step < 0 && rolled && <PrintPdfButton label="Imprimer" />}
      </header>

      {/* Le chrono et la suite de l'oral restent en haut de l'écran. */}
      <div className="no-print sticky top-14 lg:top-0 z-20 -mx-3 px-3 sm:-mx-6 sm:px-6 py-2.5 page-ground space-y-2.5">
        <OralTimeline oral={oral} step={correcting ? oral.phases.length : step} remaining={remaining} />
        {phase && (
          <div className="flex items-center justify-between gap-3">
            <p role={over ? "alert" : undefined} className={`text-sm leading-snug ${over ? "font-bold text-red-700 dark:text-red-300" : "text-slate-700 dark:text-slate-300"}`}>
              {over ? (
                "Temps écoulé."
              ) : paused ? (
                "En pause."
              ) : speech.target ? (
                <span role="status">
                  <Listening hearing={speech.hearing} />
                </span>
              ) : (
                <span className="max-sm:hidden">{phase.advice}</span>
              )}
            </p>
            <div className="shrink-0 flex gap-2">
              {!over && (
                <button
                  type="button"
                  onClick={togglePause}
                  aria-label={paused ? "Reprendre le chrono" : "Mettre le chrono en pause"}
                  className={`${plain} px-3`}
                >
                  {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              )}
              <button type="button" onClick={() => go(step + 1)} className={main}>
                {next ? START[next.id] : "Corriger"}
              </button>
            </div>
          </div>
        )}
        {correcting && !complete && (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {english
              ? "Compare avec les exemples, puis note-toi en bas de la page. Ils sont courts exprès : à l'oral, développe chaque idée avec un exemple."
              : `Lis chaque corrigé et donne-toi les points de ta réponse : ${graded} sur ${toGrade.length}.`}
          </p>
        )}
      </div>

      {/* Sur téléphone, la consigne défile avec la page : la barre du haut reste petite. */}
      {phase && <p className="no-print sm:hidden text-sm leading-snug text-slate-700 dark:text-slate-300">{phase.advice}</p>}
      {speakable.length > 0 && (
        <MicroSetup speech={speech}>
          Réponds sous chaque question{speech.places.length > 0 && " : écris, ou appuie sur « Parler »"}. Tu retrouves tes réponses à la correction.
        </MicroSetup>
      )}

      {step < 0 && (
        <section className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="p-4 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{drawn ? "Ta planche" : "Au programme"}</h2>
            <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
              {exercises.map((exercise, index) => (
                <li key={exercise.id} className="grid sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline gap-x-4 py-2.5 last:pb-0">
                  <span className={`text-sm font-bold ${subjectStyle(oral.id).text}`}>
                    {exercise.part ? PART_LABELS[exercise.part] : `Exercice ${index + 1}`}
                  </span>
                  <span className="min-w-0 text-lg font-extrabold text-slate-900 dark:text-white">
                    {drawn && !rolled ? (
                      <Reel titles={titles[index]} duration={1100 + 600 * index} onEnd={index === exercises.length - 1 ? () => setRolled(true) : undefined} />
                    ) : (
                      <span className="block leading-7">{exercise.title}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 border-t border-slate-200 dark:border-slate-800 p-4 sm:px-6">
            <button type="button" onClick={() => go(0)} disabled={!rolled} className={`${main} sm:order-3 sm:ml-auto py-3.5 text-base disabled:opacity-50 disabled:cursor-default`}>
              <Play className="w-5 h-5" /> {START.prepare}
            </button>
            <button type="button" onClick={onDraw} disabled={!rolled} className={`${plain} disabled:opacity-50 disabled:cursor-default`}>
              <Dices className="w-4 h-4" /> Autre tirage
            </button>
            <button type="button" onClick={() => go(oral.phases.length)} disabled={!rolled} className={`${plain} disabled:opacity-50 disabled:cursor-default`}>
              <Eye className="w-4 h-4" /> {exercises.length > 1 ? "Voir les corrigés" : "Voir le corrigé"}
            </button>
          </div>
          {speech.places.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 p-4 sm:px-6">
              <MicroSetup speech={speech}>Pendant le passage, tu pourras écrire tes réponses, ou les dire et les voir s&apos;écrire.</MicroSetup>
            </div>
          )}
        </section>
      )}

      {rolled && (
        <article className={`print-article space-y-5 ${drawn && step < 0 ? "step-in" : ""}`}>
          <p className="hidden print:block text-sm font-bold">
            {oral.title} : {oral.phases.map((item) => `${item.label.toLowerCase()} ${item.minutes} min`).join(", ")}
          </p>
          {exercises.map((exercise, index) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              label={english ? (exercise.part ? PART_LABELS[exercise.part] : "Document") : exercises.length > 1 ? `Exercice ${index + 1}` : "Exercice"}
              mode={mode}
              hints={hints}
              onHint={(key) => change({ hints: [...hints, key] })}
              asked={asked[exercise.id] ?? 0}
              onAsk={() => {
                const count = (asked[exercise.id] ?? 0) + 1;
                change({ asked: { ...asked, [exercise.id]: count } });
                if (speech.target) speech.speak(questionKey(exercise.id, "a", count - 1));
              }}
              answers={answers}
              onAnswer={(key, value) => setState((now) => ({ ...now, answers: { ...now.answers, [key]: value } }))}
              answering={{ speech, command: english ? "next question" : "question suivante", keys: speakable, onNext: listenAfter }}
              shares={shares}
              onShare={english ? undefined : (key, value) => change({ shares: { ...shares, [key]: value } })}
              action={
                onReplace &&
                phase?.id === "prepare" &&
                !replaced && (
                  <button
                    type="button"
                    onClick={() => {
                      change({ replaced: true });
                      onReplace(index);
                    }}
                    title="Comme au concours : tu peux changer un seul exercice, et la note baisse de 25 %."
                    className="no-print shrink-0 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer"
                  >
                    Changer, −25&nbsp;%
                  </button>
                )
              }
            />
          ))}
        </article>
      )}

      {correcting && english && (
        <section className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Note-toi</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Quatre points de vue, 5 points chacun.{" "}
            {Object.values(answers).some(Boolean)
              ? "Relis d'abord tes réponses. Si tu les as dites, un mot mal écrit est peut-être mal prononcé."
              : "Si tu t'es enregistré, réécoute-toi avant."}
          </p>
          <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
            {ENGLISH_CRITERIA.map((criterion) => (
              <li key={criterion.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{criterion.label}</span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">{criterion.help}</span>
                </span>
                <span role="group" aria-label={`Points pour : ${criterion.label}`} className="flex gap-1">
                  {[0, 1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={shares[criterion.id] === value}
                      onClick={() => change({ shares: { ...shares, [criterion.id]: value } })}
                      className={`w-9 h-9 rounded-lg border text-sm font-bold tabular-nums cursor-pointer ${
                        shares[criterion.id] === value
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-blue-500"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div ref={result} className="scroll-mt-40">
        {complete && (
          <KholleResult
            score={average * (replaced ? 1 - REPLACE_PENALTY : 1)}
            lines={
              english
                ? ENGLISH_CRITERIA.map(({ id, label }) => ({ label, score: shares[id], max: 5 }))
                : exercises.map((exercise, index) => ({ label: exercise.title, score: scores[index], max: 20 }))
            }
            notes={[
              ...(replaced ? ["Exercice changé pendant la préparation : 25 % en moins, comme au concours."] : []),
              ...(hints.length > 0 ? [`Indices demandés : ${hints.length}. Vise moins la prochaine fois, le jury note aussi ton autonomie.`] : []),
            ]}
            onDraw={onDraw}
            onRestart={() => {
              setState(NEW_RUN);
              top.current?.scrollIntoView({ block: "start" });
            }}
          />
        )}
      </div>
    </div>
  );
}
