"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Play } from "lucide-react";
import { getChapterById, getSubjectById, isInProgram } from "@/lib/curriculum";
import { chapterKey, chapterLevel, isDue } from "@/lib/srs-storage";
import { DURATIONS, modeOf, readChoice, saveChoice, type AgentChoice } from "@/lib/agent-choice";
import { getLastPage, TAB_NAMES, type LastPage } from "@/lib/last-page";
import { subjectStyle } from "@/lib/subject-style";
import { useProgress, type ChapterCount } from "./useProgress";
import { useProfile } from "./useProfile";
import ProgramChoice from "@/components/agent/ProgramChoice";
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

/** Accueil : la séance du jour et le calendrier du concours à gauche, ce qui attend à droite. */
export default function Dashboard({ chapters, totals }: DashboardProps) {
  const router = useRouter();
  const { ready: progressReady, records, mistakes, results, ds } = useProgress();
  const { ready: profileReady, session } = useProfile();
  const [choice, setChoice] = useState<AgentChoice>({ minutes: 20, chapters: [] });
  const [last, setLast] = useState<LastPage | null>(null);
  const ready = progressReady && profileReady;

  useEffect(() => {
    setChoice(readChoice());
    setLast(getLastPage());
  }, []);

  const started = chapters
    .filter((chapter) => isInProgram(chapter.subjectId, chapter.chapterId, session.year))
    .map((chapter) => ({
      ...chapter,
      level: chapterLevel(chapter.subjectId, chapter.chapterId, chapter.cards, records, results, ds),
    }))
    .filter((chapter) => chapter.level > 0);
  const weakest = [...started].sort((a, b) => a.level - b.level)[0];
  const due = Object.values(records).filter((record) => isDue(record)).length;
  const errors = Object.keys(mistakes).length;
  const isNew = ready && started.length === 0 && due === 0 && errors === 0;
  const mode = modeOf(choice, isNew, session.year);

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

  // Enregistré à chaque changement : les chapitres cochés sont encore là à la prochaine visite.
  const change = (next: AgentChoice) => {
    setChoice(next);
    saveChoice(next);
  };

  return (
    <section aria-label="Tableau de bord" className="grid grid-cols-1 lg:grid-cols-[8fr_5fr] gap-4">
      <div className="@container min-w-0 rounded-2xl bg-blue-600 dark:bg-blue-900 text-white p-5 sm:p-7 flex flex-col justify-between gap-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-4 sm:gap-x-8 sm:gap-y-3 items-start">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
            {isNew ? "Ta première séance" : "Ta séance du jour"}
          </h1>
          {/* Le choix du programme se met à côté du compte à rebours si la carte est assez large, sinon dessous. */}
          <p className={`text-right ${isNew ? "@min-[37.5rem]:row-span-2" : "@min-[29rem]:row-span-2"}`}>
            <strong className="block text-4xl sm:text-6xl font-extrabold tracking-tight tabular-nums leading-none">
              {ready ? count : "…"}
            </strong>
            <span className="block mt-1 text-xs sm:text-sm text-white">{ready ? countLabel : "…"}</span>
          </p>
          <div className={`col-span-2 ${isNew ? "@min-[37.5rem]:col-span-1" : "@min-[29rem]:col-span-1"}`}>
            <ProgramChoice
              choice={choice}
              onChange={change}
              beginner={isNew}
              session={session.year}
              levels={new Map(started.map((chapter) => [chapterKey(chapter.subjectId, chapter.chapterId), chapter.level]))}
              tone="blue"
            />
          </div>
        </div>

        <div className="flex flex-col @min-[31rem]:flex-row @min-[31rem]:items-center gap-3">
          {mode !== "check" && (
            <div role="group" aria-label="Durée de la séance" className="grid grid-cols-4 gap-1 rounded-xl bg-black/20 p-1">
              {DURATIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={choice.minutes === value}
                  onClick={() => change({ ...choice, minutes: value })}
                  className={`px-1.5 @min-[20rem]:px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap cursor-pointer ${
                    choice.minutes === value ? "bg-[#fff] text-blue-700" : "text-white hover:bg-white/15"
                  }`}
                >
                  {value} min
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => router.push("/agent?direct")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#fff] text-blue-700 hover:bg-blue-50 px-6 py-3 text-base font-extrabold cursor-pointer"
          >
            <Play className="w-5 h-5" /> Commencer
          </button>
        </div>

        <Timeline session={session} now={ready ? Date.now() : 0} />
      </div>

      <ul className="min-w-0 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
        {isNew ? (
          <>
            <Row figure={String(totals.chapterCount)} title="chapitres" detail="cours, fiche, exercices et devoir corrigés" />
            <Row figure={totals.qcm.toLocaleString("fr-FR")} title="questions de QCM" />
            <Row figure={totals.cards.toLocaleString("fr-FR")} title="cartes de révision" />
            <Row figure={String(totals.kholles)} title="sujets de khôlle" href="/kholle" />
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
