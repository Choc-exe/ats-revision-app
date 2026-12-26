"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Brain,
  CalendarClock,
  Layers,
  PenLine,
  Presentation,
  Sparkles,
  Target,
} from "lucide-react";
import { getChapterById, getSubjectById, isInProgram } from "@/lib/curriculum";
import { toConfirm } from "@/lib/concours";
import { chapterLevel, isDue } from "@/lib/srs-storage";
import { useProgress, type ChapterCount } from "./useProgress";
import { useProfile } from "./useProfile";

const DAY = 24 * 60 * 60 * 1000;

function daysUntil(date: string): number {
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / DAY);
}

interface DashboardProps {
  chapters: ChapterCount[];
  totals: {
    chapterCount: number;
    qcm: number;
    cards: number;
    ds: number;
    kholles: number;
  };
}

/** Cockpit d'accueil : hero de lancement à gauche + 4 tuiles de pilotage à droite. */
export default function Dashboard({ chapters, totals }: DashboardProps) {
  const { ready: progressReady, records, mistakes, results, ds } = useProgress();
  const { ready: profileReady, session } = useProfile();
  const ready = progressReady && profileReady;

  const due = Object.values(records).filter((record) => isDue(record)).length;
  const errors = Object.keys(mistakes).length;
  const started = chapters
    .filter((chapter) => isInProgram(chapter.subjectId, chapter.chapterId, session.year))
    .map((chapter) => ({
      ...chapter,
      level: chapterLevel(chapter.subjectId, chapter.chapterId, chapter.cards, records, results, ds),
    }))
    .filter((chapter) => chapter.level > 0);
  const weakest = [...started].sort((a, b) => a.level - b.level)[0];
  const weakestMeta = weakest && getChapterById(weakest.subjectId, weakest.chapterId);

  const written = ready ? daysUntil(session.writtenStart) : 0;
  // Avant la rentrée, on compte les jours jusqu'à elle ; ensuite, jusqu'aux écrits.
  const school = ready ? daysUntil(session.schoolStart) : 0;
  const registration = ready && session.registrationEnd ? daysUntil(session.registrationEnd) : -1;
  const ahead = school > 0;

  return (
    <section aria-label="Tableau de bord" className="grid grid-cols-1 lg:grid-cols-[8fr_5fr] gap-5 items-stretch">
      {/* Colonne gauche : Hero Cockpit (ratio Fibonacci 8:5) */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 flex flex-col justify-between gap-5 shadow-xs">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-blue-500/10 dark:bg-sky-400/10 blur-2xl"
        />

        <div className="relative space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-sky-950/70 dark:text-sky-300 border border-blue-200/70 dark:border-sky-800/70">
              <Sparkles className="w-3 h-3" />
              <span>Concours ATS {ready ? session.year : "…"}</span>
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {!ready ? "…" : ahead ? "Préparation avant la rentrée" : written > 0 ? `Écrits dans ${written} j` : written > -3 ? "Écrits en cours" : "Session terminée"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Révisions Prépa ATS
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
            Tout le programme officiel pour s&apos;entraîner efficacement chaque jour : cours, fiches, répétition espacée et sujets type concours.
          </p>

          {/* Chiffres clés compacts */}
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              `${totals.chapterCount} chapitres`,
              `${totals.qcm} QCM`,
              `${totals.cards} cartes`,
              `${totals.ds} devoirs`,
              `${totals.kholles} khôlles`,
            ].map((stat) => (
              <span
                key={stat}
                className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                {stat}
              </span>
            ))}
          </div>
        </div>

        {/* Actions principales */}
        <div className="relative flex flex-wrap items-center gap-2.5 pt-2">
          <Link
            href="/agent"
            className="inline-flex items-center gap-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-bold shadow-xs transition-colors"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span>Commencer ma séance</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>

          <Link
            href="/devoirs"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 dark:hover:border-sky-400 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 transition-colors"
          >
            <PenLine className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Devoirs surveillés</span>
          </Link>

          <Link
            href="/kholle"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 dark:hover:border-sky-400 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 transition-colors"
          >
            <Presentation className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Khôlles</span>
          </Link>
        </div>
      </div>

      {/* Colonne droite : Grille 2x2 des indicateurs du jour */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="min-w-0 flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-sky-950/60 text-blue-600 dark:text-sky-400 flex items-center justify-center">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <span className="block text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
              {!ready ? "…" : ahead ? `J-${school}` : written > 0 ? `J-${written}` : written > -3 ? "Jour J" : "Fait"}
            </span>
            <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {!ready
                ? "…"
                : ahead
                  ? `Rentrée le ${session.schoolStartLabel}`
                  : `Écrits ${session.writtenLabel}${toConfirm(session)}`}
              {registration > 0 && `. Fin des inscriptions dans ${registration} j`}
            </span>
          </div>
        </div>

        <Link
          href="/cartes-du-jour"
          className="min-w-0 flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500 dark:hover:border-amber-400 p-4 shadow-xs transition-colors group"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="block text-2xl font-extrabold text-slate-900 dark:text-white font-mono group-hover:text-amber-600 dark:group-hover:text-amber-400">
              {ready ? due : "…"}
            </span>
            <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              carte{due > 1 ? "s" : ""} à revoir aujourd&apos;hui
            </span>
          </div>
        </Link>

        <Link
          href="/cartes-du-jour#erreurs"
          className="min-w-0 flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-red-500 dark:hover:border-red-400 p-4 shadow-xs transition-colors group"
        >
          <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <span className="block text-2xl font-extrabold text-slate-900 dark:text-white font-mono group-hover:text-red-600 dark:group-hover:text-red-400">
              {ready ? errors : "…"}
            </span>
            <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              erreur{errors > 1 ? "s" : ""} à corriger
            </span>
          </div>
        </Link>

        <Link
          href={
            weakest
              ? `/${weakest.subjectId}/${weakest.chapterId}/synthese`
              : "/mathematiques/00-raisonnement-calculs-base/cours"
          }
          className="min-w-0 flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500 dark:hover:border-emerald-400 p-4 shadow-xs transition-colors group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Target className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="flex items-center gap-1 text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
              {weakestMeta ? "À renforcer" : "Démarrer"}
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </span>
            <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
              {weakestMeta
                ? `${getSubjectById(weakest.subjectId)?.shortTitle} ${weakestMeta.number} (${weakest.level} %)`
                : "Maths 00 : bases de calcul"}
            </span>
          </div>
        </Link>
      </div>
    </section>
  );
}
