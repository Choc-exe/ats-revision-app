"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { titleFont } from "@/app/title-font";
import { isInProgram, shortTitle } from "@/lib/curriculum";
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

/** Une case sous la courbe : un nombre, ce qu'il compte, et où le travailler. */
function Task({ figure, title, detail, href, color }: { figure: React.ReactNode; title: string; detail?: string; href?: string; color?: string }) {
  const content = (
    <>
      <span className={`min-w-20 md:min-w-17 shrink-0 font-title text-3xl leading-none font-extrabold tabular-nums whitespace-nowrap ${color ?? "text-slate-900 dark:text-white"}`}>
        {figure}
      </span>
      <span className="min-w-0 flex-1 text-sm leading-snug">
        <span className="block font-bold text-slate-900 dark:text-white">{title}</span>
        {detail && <span className="block text-slate-600 dark:text-slate-400">{detail}</span>}
      </span>
    </>
  );
  const box = "h-full flex items-center gap-3.5 px-4 py-4";
  return (
    <li className="bg-white dark:bg-slate-900">
      {href ? (
        <Link href={href} className={`${box} hover:bg-slate-50 dark:hover:bg-slate-800/60`}>
          {content}
        </Link>
      ) : (
        <span className={box}>{content}</span>
      )}
    </li>
  );
}

/** Accueil : l'année du concours et la séance du jour, puis ce qui attend. */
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
    <section aria-label="Tableau de bord" className={`${titleFont.variable} space-y-4`}>
      {/* Toute la carte mène à la séance : le programme et la durée se choisissent sur sa page. */}
      <div className="@container/hero">
        <div className="group relative overflow-hidden rounded-2xl bg-blue-600 dark:bg-blue-900 text-white @4xl/hero:h-[27.5rem]">
          {/* Large : le texte est posé sur le dessin. Moyen : le bouton passe à droite du titre. Étroit : tout est à la suite. */}
          <div className="relative p-5 sm:p-7 flex flex-col gap-5 @xl/hero:flex-row @xl/hero:justify-between @4xl/hero:flex-col @4xl/hero:items-start">
            <div>
              <h1 className="font-title text-3xl sm:text-[2.5rem] leading-none font-extrabold text-balance">{isNew ? "Ta première séance" : "Ta séance du jour"}</h1>
              <p className="mt-2 text-sm sm:text-base">
                {isNew ? "Fais le point sur ton niveau, ou travaille les chapitres de ton choix." : "Laisse l'agent choisir, ou travaille les chapitres de ton choix."}
              </p>
            </div>
            <Link
              href="/agent"
              className="shrink-0 @xl/hero:self-start inline-flex items-center justify-center gap-2 rounded-xl bg-[#fff] text-blue-700 group-hover:bg-blue-50 px-6 py-3 text-base font-extrabold"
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
            <div className="h-64 @4xl/hero:hidden" />
          )}
        </div>
      </div>

      {/* Sur une ligne ; quatre cases passent à deux par deux quand la place manque. */}
      <ul className="grid gap-px rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 overflow-hidden md:grid-flow-col md:auto-cols-fr md:max-xl:has-[>:nth-child(4)]:grid-flow-row md:max-xl:has-[>:nth-child(4)]:grid-cols-2">
        {isNew ? (
          <>
            <Task figure={totals.chapterCount} title="chapitres" detail="cours, fiche, devoir" />
            <Task figure={totals.qcm.toLocaleString("fr-FR")} title="questions de QCM" />
            <Task figure={totals.cards.toLocaleString("fr-FR")} title="cartes de révision" />
            <Task figure={totals.kholles} title="exercices de khôlle" href="/kholle" />
          </>
        ) : (
          <>
            <Task figure={ready ? due : "…"} title={due > 1 ? "cartes à revoir" : "carte à revoir"} detail="aujourd'hui" href="/cartes-du-jour" />
            <Task figure={ready ? errors : "…"} title={errors > 1 ? "erreurs à refaire" : "erreur à refaire"} detail="dans les QCM" href="/cartes-du-jour#erreurs" />
            {weakest && (
              <Task
                figure={`${weakest.level}\u00a0%`}
                title={shortTitle(weakest.subjectId, weakest.chapterId)}
                detail="ton point faible"
                href={`/${weakest.subjectId}/${weakest.chapterId}/synthese`}
                color={subjectStyle(weakest.subjectId).text}
              />
            )}
            {last && (
              <Task
                figure={<Play className="w-7 h-7" />}
                title={`Reprendre : ${TAB_NAMES[last.tab]}`}
                detail={shortTitle(last.subjectId, last.chapterId)}
                href={`/${last.subjectId}/${last.chapterId}/${last.tab}`}
                color={subjectStyle(last.subjectId).text}
              />
            )}
          </>
        )}
      </ul>
    </section>
  );
}
