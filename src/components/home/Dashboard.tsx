"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Play } from "lucide-react";
import { getChapterById, getSubjectById, isInProgram } from "@/lib/curriculum";
import { chapterLevel, getLevels, getSessions, isDue, saveLevel, type SessionRecord } from "@/lib/srs-storage";
import { getLastPage, TAB_NAMES, type LastPage } from "@/lib/last-page";
import { subjectStyle } from "@/lib/subject-style";
import { useProgress, type ChapterCount } from "./useProgress";
import { useProfile } from "./useProfile";
import Timeline from "./Timeline";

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
  totals: { chapterCount: number; qcm: number; cards: number; ds: number; kholles: number };
}

/** Une ligne du volet de droite : un nombre, ce qu'il compte, et où le travailler. */
function Row({ figure, title, detail, href, color }: { figure: string; title: string; detail?: string; href?: string; color?: string }) {
  const content = (
    <>
      <span className={`w-16 shrink-0 whitespace-nowrap text-2xl font-extrabold tabular-nums ${color ?? "text-slate-900 dark:text-white"}`}>{figure}</span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-bold text-slate-900 dark:text-white">{title}</span>
        {detail && <span className="block text-sm text-slate-600 dark:text-slate-400">{detail}</span>}
      </span>
    </>
  );
  const box = "flex-1 flex items-center gap-3 px-4 sm:px-5 py-3";
  return (
    <li className="flex-1 flex">
      {href ? (
        <Link href={href} className={`${box} hover:bg-slate-50 dark:hover:bg-slate-800/60`}>
          {content}
          <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
        </Link>
      ) : (
        <span className={box}>{content}</span>
      )}
    </li>
  );
}

/** Accueil : la séance du jour et l'année du concours à gauche, ce qui attend à droite. */
export default function Dashboard({ chapters, totals }: DashboardProps) {
  const { ready: progressReady, records, mistakes, results, ds } = useProgress();
  const { ready: profileReady, session } = useProfile();
  const [last, setLast] = useState<LastPage | null>(null);
  const [past, setPast] = useState<{ levels: [string, number][]; sessions: SessionRecord[] }>({ levels: [], sessions: [] });
  const ready = progressReady && profileReady;

  const program = chapters
    .filter((chapter) => isInProgram(chapter.subjectId, chapter.chapterId, session.year))
    .map((chapter) => ({
      ...chapter,
      level: chapterLevel(chapter.subjectId, chapter.chapterId, chapter.cards, records, results, ds),
    }));
  const started = program.filter((chapter) => chapter.level > 0);
  // Au dixième près : la courbe de l'accueil avance même les petits jours.
  const average = Math.round((10 * program.reduce((sum, { level }) => sum + level, 0)) / Math.max(1, program.length)) / 10;
  const weakest = [...started].sort((a, b) => a.level - b.level)[0];
  const due = Object.values(records).filter((record) => isDue(record)).length;
  const errors = Object.keys(mistakes).length;
  const isNew = ready && started.length === 0 && due === 0 && errors === 0;

  useEffect(() => setLast(getLastPage()), []);
  // « records » change aussi quand la progression d'un autre appareil arrive : la courbe se relit.
  useEffect(() => {
    if (!ready) return;
    if (average > 0) saveLevel(average);
    setPast({ levels: getLevels(), sessions: getSessions() });
  }, [ready, average, records]);

  const school = ready ? daysUntil(session.schoolStart) : 0;
  const written = ready ? daysUntil(session.writtenStart) : 0;
  const [count, countLabel] =
    school > 0
      ? [String(school), "jours avant la rentrée"]
      : written > 0
        ? [String(written), written > 1 ? "jours avant les écrits" : "jour avant les écrits"]
        : written > -3
          ? ["Jour J", "les écrits ont commencé"]
          : ["Fait", "les écrits sont passés"];

  return (
    <section aria-label="Tableau de bord" className="grid grid-cols-1 lg:grid-cols-[8fr_5fr] gap-4">
      {/* Toute la carte mène à la séance : le programme et la durée se choisissent sur sa page. */}
      <div className="@container/hero min-w-0">
        <div className="group relative h-full flex flex-col overflow-hidden rounded-2xl bg-blue-600 dark:bg-blue-900 text-white">
          {/* Sur une largeur étroite, tout est à la suite. Sinon, le bouton passe à droite du titre. */}
          <div className="relative p-5 sm:p-7 flex flex-col gap-5 @min-[35rem]/hero:flex-row @min-[35rem]/hero:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">{isNew ? "Ta première séance" : "Ta séance du jour"}</h1>
              <p className="mt-1.5 text-sm sm:text-base text-pretty">
                {isNew ? "Fais le point sur ton niveau, ou travaille les chapitres de ton choix." : "Laisse l'agent choisir, ou travaille les chapitres de ton choix."}
              </p>
            </div>
            <Link
              href="/agent"
              className="shrink-0 @min-[35rem]/hero:self-start inline-flex items-center justify-center gap-2 rounded-xl bg-[#fff] text-blue-700 group-hover:bg-blue-50 px-6 py-3 text-base font-extrabold"
            >
              Choisir ma séance <ArrowRight className="w-5 h-5" />
              <span className="absolute inset-0 z-10" />
            </Link>
          </div>
          {ready ? (
            <Timeline
              session={session}
              now={Date.now()}
              level={average}
              levels={past.levels}
              sessions={past.sessions}
              count={count}
              countLabel={countLabel}
              isNew={isNew}
            />
          ) : (
            <div className="flex-1 min-h-64" />
          )}
        </div>
      </div>

      <ul className="min-w-0 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {isNew ? (
          <>
            <Row figure={String(totals.chapterCount)} title="chapitres" detail="cours, fiche, exercices et devoir corrigés" />
            <Row figure={totals.qcm.toLocaleString("fr-FR")} title="questions de QCM" />
            <Row figure={totals.cards.toLocaleString("fr-FR")} title="cartes de révision" />
            <Row figure={String(totals.kholles)} title="exercices de khôlle" href="/kholle" />
          </>
        ) : (
          <>
            <Row figure={ready ? String(due) : "…"} title={due > 1 ? "cartes à revoir" : "carte à revoir"} detail="aujourd'hui" href="/cartes-du-jour" />
            <Row figure={ready ? String(errors) : "…"} title={errors > 1 ? "erreurs à refaire" : "erreur à refaire"} detail="questions de QCM ratées" href="/cartes-du-jour#erreurs" />
            {weakest && (
              <Row
                figure={`${weakest.level}\u00a0%`}
                title={getChapterById(weakest.subjectId, weakest.chapterId)?.title ?? ""}
                detail="ton chapitre le plus fragile"
                href={`/${weakest.subjectId}/${weakest.chapterId}/synthese`}
                color={subjectStyle(weakest.subjectId).text}
              />
            )}
            {last && (
              <li className="flex-1 flex">
                <Link
                  href={`/${last.subjectId}/${last.chapterId}/${last.tab}`}
                  className="flex-1 flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <span className="w-16 shrink-0">
                    <Play className={`w-6 h-6 ${subjectStyle(last.subjectId).text}`} />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block text-sm font-bold text-slate-900 dark:text-white">
                      Reprendre : {TAB_NAMES[last.tab]}
                    </span>
                    <span className="block text-sm text-slate-600 dark:text-slate-400">
                      {getSubjectById(last.subjectId)?.shortTitle}, {getChapterById(last.subjectId, last.chapterId)?.title}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            )}
          </>
        )}
      </ul>
    </section>
  );
}
