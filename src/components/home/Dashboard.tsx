"use client";

import Link from "next/link";
import { ArrowRight, Bot, Brain, CalendarClock, Layers, Target } from "lucide-react";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { CONCOURS } from "@/lib/concours";
import { chapterLevel, isDue } from "@/lib/srs-storage";
import { useProgress, type ChapterCount } from "./useProgress";

const DAY = 24 * 60 * 60 * 1000;

function daysUntil(date: string): number {
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / DAY);
}

/** Ce qu'il faut réviser en premier : échéance, cartes du jour, erreurs, chapitre le plus faible. */
export default function Dashboard({ chapters }: { chapters: ChapterCount[] }) {
  const { ready, records, mistakes, results, ds } = useProgress();

  const due = Object.values(records).filter((record) => isDue(record)).length;
  const errors = Object.keys(mistakes).length;
  const started = chapters
    .map((chapter) => ({
      ...chapter,
      level: chapterLevel(chapter.subjectId, chapter.chapterId, chapter.cards, records, results, ds),
    }))
    .filter((chapter) => chapter.level > 0);
  const weakest = [...started].sort((a, b) => a.level - b.level)[0];
  const weakestMeta = weakest && getChapterById(weakest.subjectId, weakest.chapterId);

  const written = ready ? daysUntil(CONCOURS.writtenStart) : 0;
  const registration = ready ? daysUntil(CONCOURS.registrationEnd) : -1;
  const card =
    "min-w-0 flex flex-col justify-between gap-2 rounded-2xl border p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800";
  const big = "block text-2xl font-extrabold text-slate-900 dark:text-white";
  const small = "block text-xs text-slate-600 dark:text-slate-400";

  return (
    <section aria-label="Aujourd'hui" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Link
        href="/agent"
        className="col-span-2 lg:col-span-4 flex items-center gap-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white p-4 sm:p-5 transition-colors"
      >
        <Bot className="w-8 h-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-base sm:text-lg font-extrabold">Commencer ma séance</span>
          <span className="block text-sm text-blue-50">
            L&apos;agent choisit quoi réviser selon ton temps, tes oublis et tes erreurs.
          </span>
        </span>
        <ArrowRight className="w-5 h-5 shrink-0" />
      </Link>

      <div className={card}>
        <CalendarClock className="w-5 h-5 text-blue-600 dark:text-sky-400" />
        <span>
          <span className={big}>{!ready ? "…" : written > 0 ? `J-${written}` : written > -3 ? "C'est maintenant" : "Terminé"}</span>
          <span className={small}>
            Écrits {CONCOURS.writtenLabel}
            {registration >= 0 && `. Inscription : encore ${registration} jour${registration > 1 ? "s" : ""}`}
          </span>
        </span>
      </div>

      <Link href="/cartes-du-jour" className={`${card} hover:border-blue-500 transition-colors`}>
        <Layers className="w-5 h-5 text-blue-600 dark:text-sky-400" />
        <span>
          <span className={big}>{ready ? due : "…"}</span>
          <span className={small}>carte{due > 1 ? "s" : ""} à revoir aujourd&apos;hui</span>
        </span>
      </Link>

      <Link href="/carnet-erreurs" className={`${card} hover:border-blue-500 transition-colors`}>
        <Brain className="w-5 h-5 text-blue-600 dark:text-sky-400" />
        <span>
          <span className={big}>{ready ? errors : "…"}</span>
          <span className={small}>erreur{errors > 1 ? "s" : ""} à refaire</span>
        </span>
      </Link>

      <Link
        href={weakest ? `/${weakest.subjectId}/${weakest.chapterId}/synthese` : "/mathematiques/00-raisonnement-calculs-base/cours"}
        className={`${card} hover:border-blue-500 transition-colors`}
      >
        <Target className="w-5 h-5 text-blue-600 dark:text-sky-400" />
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-sm font-bold text-slate-900 dark:text-white">
            {weakestMeta ? "À renforcer" : "Par où commencer"} <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </span>
          <span className={small}>
            {weakestMeta
              ? `${getSubjectById(weakest.subjectId)?.shortTitle} ${weakestMeta.number}, ${weakestMeta.title} (${weakest.level} %)`
              : "Maths 00 : raisonnement et calculs de base"}
          </span>
        </span>
      </Link>
    </section>
  );
}
