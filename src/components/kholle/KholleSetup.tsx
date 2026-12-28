"use client";

import React, { useState } from "react";
import { Dices, Play } from "lucide-react";
import ChapterPicker from "@/components/agent/ChapterPicker";
import { useProfile } from "@/components/home/useProfile";
import Segmented from "@/components/layout/Segmented";
import { nameChapters } from "@/lib/agent-choice";
import { getChapterById } from "@/lib/curriculum";
import { formatScore } from "@/lib/ds";
import type { KholleChoice } from "@/lib/kholle-choice";
import { drawSize, oralKey, oralOf, oralWith, ORALS, PART_LABELS, type OralSummary } from "@/lib/kholles";
import type { DsRecord } from "@/lib/srs-storage";
import { subjectStyle } from "@/lib/subject-style";
import OralTimeline from "./OralTimeline";

interface KholleSetupProps {
  choice: KholleChoice;
  onChange: (choice: Partial<KholleChoice>) => void;
  /** Exercices de la matière, dans les chapitres choisis. */
  pool: OralSummary[];
  records: Record<string, DsRecord>;
  /** Titres de la khôlle commencée, s'il y en a une. */
  current?: string;
  onDraw: () => void;
  onOpen: (id: string) => void;
  onResume: () => void;
}

/** Exercices d'une moitié du programme, avec la dernière note. */
function ExerciseList({ title, exercises, records, onOpen }: { title?: string; exercises: OralSummary[]; records: Record<string, DsRecord>; onOpen: (id: string) => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
      {title && <h3 className={`text-sm font-extrabold ${subjectStyle(exercises[0].subjectId).text}`}>{title}</h3>}
      <ul className={title ? "mt-1" : "-my-1 md:columns-2 md:gap-x-10"}>
        {exercises.map((exercise) => {
          const record = records[oralKey(exercise.id)];
          return (
            <li key={exercise.id} className="break-inside-avoid border-b border-slate-100 dark:border-slate-800 last:border-0">
              <button
                type="button"
                onClick={() => onOpen(exercise.id)}
                className="group flex w-full items-center justify-between gap-4 py-2.5 text-left cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                    {exercise.title}
                  </span>
                  {exercise.subjectId !== "anglais" && (
                    <span className="block text-xs text-slate-600 dark:text-slate-400">{getChapterById(exercise.subjectId, exercise.chapterId)?.title}</span>
                  )}
                </span>
                {record && (
                  <span className="shrink-0 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatScore(Math.round(record.score * 2) / 2)} / 20
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Choix de la matière et des chapitres, tirage au sort, ou un exercice à la carte. */
export default function KholleSetup({ choice, onChange, pool, records, current, onDraw, onOpen, onResume }: KholleSetupProps) {
  const { session } = useProfile();
  const [picking, setPicking] = useState(false);
  const size = drawSize(oralOf(choice.subject).id, pool);
  const oral = oralWith(choice.subject, size);
  const own = choice.chapters.filter((key) => key.startsWith(`${oral.id}/`));
  const minutes = oral.phases.reduce((sum, phase) => sum + phase.minutes, 0);
  const parts = oral.parts.filter((part) => pool.some((exercise) => exercise.part === part));
  const english = oral.id === "anglais";
  const line = "border-t border-slate-200 dark:border-slate-800";

  return (
    <>
      {current && (
        <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-blue-300 dark:border-sky-800 bg-blue-50/60 dark:bg-sky-950/40 p-4 sm:px-6">
          <p className="min-w-0 text-sm text-slate-700 dark:text-slate-300">
            <strong className="block font-bold text-slate-900 dark:text-white">Khôlle en cours</strong>
            {current}
          </p>
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-600 dark:border-sky-400 px-4 py-2.5 text-sm font-bold text-blue-700 dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-sky-950 cursor-pointer"
          >
            <Play className="w-4 h-4" /> Reprendre
          </button>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="p-4 sm:p-6 space-y-5">
          <Segmented
            label="Matière"
            tabs
            options={ORALS.map(({ id, label }) => ({ id, label }))}
            value={oral.id}
            onChange={(subject) => onChange({ subject })}
          />
          <div>
            <h2 className={`text-lg font-extrabold ${subjectStyle(oral.id).text}`}>{oral.title}</h2>
            <p className="text-sm text-slate-700 dark:text-slate-300">{oral.rule}</p>
          </div>
          <OralTimeline oral={oral} step={-1} />
        </div>

        {!english && (
          <div className={`${line} flex items-center justify-between gap-4 px-4 py-4 sm:px-6`}>
            <p className="min-w-0 text-sm text-slate-700 dark:text-slate-300">
              <strong className="block font-bold text-slate-900 dark:text-white">Chapitres du tirage</strong>
              {own.length === 0 ? "Tout le programme" : nameChapters(own, session.year)}
              {size === 1 && <span className="block">Il n'y a qu'un exercice à tirer ici : l'oral dure la moitié du temps.</span>}
            </p>
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:border-blue-500 dark:hover:border-sky-400 cursor-pointer"
            >
              {own.length === 0 ? "Choisir" : "Modifier"}
            </button>
          </div>
        )}

        {/* Sur téléphone, le bouton reste en bas de l'écran. */}
        <div
          className={`${line} sticky bottom-0 sm:static z-10 rounded-b-2xl bg-white dark:bg-slate-900 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 flex items-center justify-between gap-4`}
        >
          <p className="text-sm text-slate-600 dark:text-slate-400">
            <strong className="block text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">Environ {minutes} min</strong>
            {oral.coefficient && `coefficient ${oral.coefficient} au concours`}
          </p>
          <button
            type="button"
            onClick={onDraw}
            disabled={pool.length === 0}
            className="shrink-0 sm:min-w-64 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 sm:px-6 py-3.5 text-base font-bold text-white enabled:hover:bg-blue-700 enabled:cursor-pointer disabled:opacity-50"
          >
            <Dices className="w-5 h-5" /> {english ? "Tirer deux documents" : "Tirer ma planche"}
          </button>
        </div>
      </section>

      <section aria-labelledby="exercices" className="space-y-3">
        <div>
          <h2 id="exercices" className="text-base font-extrabold text-slate-900 dark:text-white">
            {english ? "Ou choisis un document" : "Ou choisis un exercice"}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {pool.length === 0
              ? "Pas encore d'exercice dans ces chapitres."
              : english
                ? "Pour préparer un sujet précis."
                : "Pour travailler un seul exercice, au tableau ou à deux."}
          </p>
        </div>
        {pool.length > 0 && (
          <div className={`grid gap-3 ${parts.length > 1 ? "md:grid-cols-2 items-start" : ""}`}>
            {parts.length > 0 ? (
              parts.map((part) => (
                <ExerciseList key={part} title={PART_LABELS[part]} exercises={pool.filter((exercise) => exercise.part === part)} records={records} onOpen={onOpen} />
              ))
            ) : (
              <ExerciseList exercises={pool} records={records} onOpen={onOpen} />
            )}
          </div>
        )}
      </section>

      {picking && (
        <ChapterPicker
          subjectId={oral.id}
          help="Le tirage ne portera que sur eux. Rien de coché : tout le programme."
          chosen={own}
          onChange={(chapters) => onChange({ chapters: [...choice.chapters.filter((key) => !key.startsWith(`${oral.id}/`)), ...chapters] })}
          onClose={() => setPicking(false)}
          session={session.year}
          levels={new Map()}
        />
      )}
    </>
  );
}
