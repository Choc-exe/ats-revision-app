"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink, Eye, Play, RotateCcw, Timer } from "lucide-react";
import { formatTime, useCountdown } from "@/components/modules/useCountdown";
import {
  answered,
  itemsOf,
  loadCopy,
  OFFICIAL_MINUTES,
  officialKey,
  saveCopy,
  scoreOf,
  type OfficialCopy,
  type OfficialPaper,
} from "@/lib/annales-anglais";
import { saveDsRecord } from "@/lib/srs-storage";
import AnswerGrid from "./AnswerGrid";
import OfficialResult from "./OfficialResult";
import PaperFrame, { useCanEmbed } from "./PaperFrame";

const card = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 cursor-pointer";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:border-blue-500 dark:hover:border-sky-400 cursor-pointer";

/** Un vrai sujet : le PDF officiel, la feuille de réponses, puis le corrigé. */
export default function OfficialSheet({ paper }: { paper: OfficialPaper }) {
  const { year, pdf } = paper;
  const items = useMemo(() => itemsOf(paper), [paper]);
  const [copy, setCopy] = useState<OfficialCopy | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [hidden, setHidden] = useState(false);
  const beside = useCanEmbed() && !hidden;
  const latest = useRef(copy);
  latest.current = copy;

  const update = useCallback(
    (next: OfficialCopy | null) => {
      setCopy(next);
      saveCopy(year, next);
    },
    [year]
  );

  const finish = useCallback(() => {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    const now = Date.now();
    update({ ...current, finishedAt: now });
    const { mark } = scoreOf(items, current.answers);
    saveDsRecord(officialKey(year), { score: Math.round(10 * mark) / 10, max: 20, date: now, missed: [] });
    setConfirming(false);
    window.scrollTo({ top: 0 });
  }, [items, update, year]);
  const { remaining, start: startClock, stop: stopClock } = useCountdown(finish);

  // Une copie commencée est reprise là où elle en était. Si les deux heures sont passées, elle est corrigée.
  useEffect(() => {
    const saved = loadCopy(year, items.length);
    setCopy(saved);
    latest.current = saved;
    if (saved && saved.finishedAt === null && saved.endsAt !== null) startClock(Math.max(1, Math.round((saved.endsAt - Date.now()) / 1000)));
  }, [items.length, startClock, year]);

  const begin = (timed: boolean) => {
    const now = Date.now();
    update({ answers: ".".repeat(items.length), startedAt: now, endsAt: timed ? now + OFFICIAL_MINUTES * 60_000 : null, finishedAt: null });
    if (timed) startClock(OFFICIAL_MINUTES * 60);
    window.scrollTo({ top: 0 });
  };
  const leave = () => {
    stopClock();
    update(null);
    setConfirming(false);
    window.scrollTo({ top: 0 });
  };

  const changeAnswers = useCallback(
    (answers: string) => {
      if (latest.current) update({ ...latest.current, answers });
    },
    [update]
  );

  const running = copy !== null && copy.finishedAt === null;
  const done = copy ? answered(copy) : 0;
  const empty = items.length - done;

  return (
    <div className={beside && running ? "page-full space-y-4" : copy && !running ? "page-wide space-y-5" : "page-narrow space-y-5"}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <Link
            href="/annales/anglais"
            className="-ml-1 inline-flex items-center gap-0.5 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline"
          >
            <ChevronLeft className="h-4 w-4" /> Vrais sujets d&apos;anglais
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Anglais, session {year}</h1>
        </div>
        {copy && !beside && (
          <div className="flex flex-wrap gap-2">
            {hidden && (
              <button type="button" onClick={() => setHidden(false)} className={secondary}>
                <Eye className="h-4 w-4" /> Afficher le sujet ici
              </button>
            )}
            <a href={pdf} target="_blank" rel="noreferrer" className={secondary}>
              <ExternalLink className="h-4 w-4" /> Ouvrir le sujet (PDF)
            </a>
          </div>
        )}
      </header>

      {!copy ? (
        <Intro paper={paper} count={items.length} onBegin={begin} />
      ) : running ? (
        <div className={beside ? "grid h-[calc(100dvh-9rem)] min-h-[32rem] grid-cols-[minmax(0,1fr)_20rem] gap-4" : ""}>
          {beside && <PaperFrame subject="Anglais" year={year} pdf={pdf} onHide={() => setHidden(true)} />}
          <section aria-label="Feuille de réponses" className={`${card} ${beside ? "flex min-h-0 flex-col overflow-hidden" : ""}`}>
            <div
              className={`z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm ${
                beside ? "" : "sticky top-14 lg:top-0"
              }`}
            >
              <span className="text-slate-600 dark:text-slate-400">
                <strong className="tabular-nums text-slate-900 dark:text-white">{done}</strong> réponse{done > 1 ? "s" : ""} sur {items.length}
              </span>
              {copy.endsAt === null ? (
                <span className="text-slate-600 dark:text-slate-400">Sans chrono</span>
              ) : (
                <span
                  role="timer"
                  className={`inline-flex items-center gap-1.5 font-mono text-base font-bold ${
                    remaining < 300 ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-white"
                  }`}
                >
                  <Timer className="h-4 w-4" /> {formatTime(remaining)}
                </span>
              )}
            </div>
            <div className={`p-3 ${beside ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : "sm:p-5"}`}>
              <AnswerGrid key={year} paper={paper} answers={copy.answers} onChange={changeAnswers} narrow={beside} />
            </div>
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 p-3 text-sm">
              {confirming ? (
                <>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {empty > 0 ? `Il reste ${empty} question${empty > 1 ? "s" : ""} sans réponse.` : "Toutes les questions ont une réponse."} Terminer ?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        stopClock();
                        finish();
                      }}
                      className={`${primary} flex-1`}
                    >
                      Terminer
                    </button>
                    <button type="button" onClick={() => setConfirming(false)} className={`${secondary} flex-1`}>
                      Continuer
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirming(true)} className={`${primary} flex-1`}>
                    Corriger ma copie
                  </button>
                  {done === 0 && (
                    <button type="button" onClick={leave} className={secondary}>
                      Quitter
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <OfficialResult paper={paper} items={items} answers={copy.answers}>
          <button type="button" onClick={leave} className={secondary}>
            <RotateCcw className="h-4 w-4" /> Refaire ce sujet
          </button>
        </OfficialResult>
      )}
    </div>
  );
}

function Intro({ paper, count, onBegin }: { paper: OfficialPaper; count: number; onBegin: (timed: boolean) => void }) {
  const steps = [
    ["Lis le vrai sujet.", "Il s'affiche à côté de ta feuille de réponses, ou dans un autre onglet sur téléphone."],
    ["Coche une lettre par question.", "Au clavier, A, B, C ou D répond et passe à la suivante. Tes réponses restent si tu fermes la page."],
    ["Corrige-toi.", "Tu vois ta note, tes points faibles et une explication pour chaque question."],
  ];
  return (
    <>
      <section className={`${card} space-y-5 p-4 sm:p-6`}>
        <ol className="space-y-3">
          {steps.map(([title, text], index) => (
            <li key={title} className="flex gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <span className="grid h-6 w-6 shrink-0 place-content-center rounded-full bg-slate-200 dark:bg-slate-700 text-xs font-bold text-slate-900 dark:text-white">
                {index + 1}
              </span>
              <span>
                <strong className="text-slate-900 dark:text-white">{title}</strong> {text}
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => onBegin(true)} className={primary}>
            <Play className="h-4 w-4" /> Commencer, en 2 h
          </button>
          <button type="button" onClick={() => onBegin(false)} className={secondary}>
            Commencer sans chrono
          </button>
        </div>
      </section>

      <section className={`${card} space-y-4 p-4 sm:p-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300`}>
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{count} questions, avec le barème du concours</h2>
        <ul className="grid grid-cols-3 gap-2 text-center">
          {[
            ["+3", "réponse juste"],
            ["−1", "réponse fausse"],
            ["0", "sans réponse"],
          ].map(([points, text]) => (
            <li key={text} className="rounded-xl bg-slate-100 dark:bg-slate-800 px-2 py-2.5">
              <span className="block text-lg font-extrabold text-slate-900 dark:text-white">{points}</span>
              <span className="block text-xs">{text}</span>
            </li>
          ))}
        </ul>
        <p>
          Au hasard entre quatre choix, tu ne gagnes rien en moyenne. Dès que tu peux en éliminer un, réponds.
        </p>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {paper.parts.map((part) => (
            <li key={part.title} className="flex justify-between gap-4 py-2">
              <span>{part.title}</span>
              <span className="shrink-0 tabular-nums">
                questions {part.from} à {part.from + part.answers.length - 1}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
