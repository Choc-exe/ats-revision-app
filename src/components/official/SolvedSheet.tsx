"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink, Eye, Square, Timer } from "lucide-react";
import PrintPdfButton from "@/components/mdx/PrintPdfButton";
import ScrollHints from "@/components/mdx/ScrollHints";
import { formatTime, useCountdown } from "@/components/modules/useCountdown";
import {
  chaptersToReview,
  itemWord,
  loadSolvedCopy,
  NO_MARK,
  questionList,
  saveSolvedCopy,
  scoreOn20,
  solvedKey,
  type SolvedCopy,
  type SolvedPaper,
} from "@/lib/annales-corrigees";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { formatDuration } from "@/lib/ds";
import { saveDsRecord } from "@/lib/srs-storage";
import { subjectInk } from "@/lib/subject-style";
import PaperFrame, { useCanEmbed } from "./PaperFrame";
import { courseHref, SolvedContext } from "./SolvedParts";

const card = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-600 px-3.5 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-blue-500 hover:text-blue-700 dark:hover:text-sky-300 cursor-pointer";

const FORMULA_FONTS = ["Main", "AMS", "Caligraphic", "Size1", "Size2", "Size3", "Size4"].map((name) => `1em KaTeX_${name}`).concat("italic 1em KaTeX_Math");

const decimal = (value: number, digits = 1) =>
  value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Un vrai sujet et son corrigé : le PDF officiel d'un côté, les questions de l'autre. */
export default function SolvedSheet({ paper, children }: { paper: SolvedPaper; children: React.ReactNode }) {
  const { subjectId, subjectTitle, year, pdf, minutes, criteria, parts } = paper;
  const key = solvedKey(subjectId, year);
  const duration = formatDuration(minutes).replaceAll(" ", "\u00a0");
  const questions = useMemo(() => parts.flatMap((part) => part.questions), [parts]);
  const [copy, setCopy] = useState<SolvedCopy>({ marks: NO_MARK.repeat(questions.length), endsAt: null });
  const [hidden, setHidden] = useState(false);
  const [page, setPage] = useState(1);
  const [over, setOver] = useState(false);
  const beside = useCanEmbed() && !hidden;
  const latest = useRef(copy);

  const update = useCallback(
    (change: Partial<SolvedCopy>) => {
      latest.current = { ...latest.current, ...change };
      setCopy(latest.current);
      saveSolvedCopy(key, latest.current);
    },
    [key]
  );
  const { remaining, running, start, stop } = useCountdown(() => {
    setOver(true);
    update({ endsAt: null });
  });

  // Les points et le chrono sont repris là où ils en étaient.
  useEffect(() => {
    const saved = loadSolvedCopy(key, questions.length);
    latest.current = saved;
    setCopy(saved);
    if (saved.endsAt !== null) start(Math.max(1, Math.round((saved.endsAt - Date.now()) / 1000)));
  }, [key, questions.length, start]);

  // Un corrigé fermé ne charge pas les polices de ses formules : sans elles, les formules manqueraient sur papier.
  useEffect(() => {
    FORMULA_FONTS.forEach((font) => document.fonts.load(font).catch(() => undefined));
  }, []);

  const toggleClock = () => {
    setOver(false);
    if (running) stop();
    else start(minutes * 60);
    update({ endsAt: running ? null : Date.now() + minutes * 60_000 });
  };

  const setMarks = useCallback(
    (marks: string) => {
      update({ marks });
      if (marks.includes(NO_MARK)) return;
      const missed = parts.flatMap(({ group, questions: own }) =>
        own
          .filter((question) => marks[questions.indexOf(question)] !== "2")
          .map(({ label }) => (group ? `${group}, question ${label}` : `${itemWord(criteria)} ${label}`))
      );
      saveDsRecord(key, { score: scoreOn20(marks), max: 20, date: Date.now(), missed: missed.slice(0, 60) });
    },
    [criteria, key, parts, questions, update]
  );
  const setMark = useCallback(
    (index: number, mark: string) => {
      const { marks } = latest.current;
      setMarks(marks.slice(0, index) + mark + marks.slice(index + 1));
    },
    [setMarks]
  );
  const showPage = useCallback(
    (target: number) => {
      if (beside) setPage(target);
      else window.open(`${pdf}#page=${target}`, "_blank", "noopener,noreferrer");
    },
    [beside, pdf]
  );
  const state = useMemo(() => ({ parts, criteria, marks: copy.marks, setMark, showPage }), [copy.marks, criteria, parts, setMark, showPage]);

  return (
    <SolvedContext.Provider value={state}>
      <div className={beside ? "page-full space-y-4" : "page-narrow space-y-5"}>
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <Link href="/annales" className="-ml-1 inline-flex items-center gap-0.5 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline">
              <ChevronLeft className="h-4 w-4" /> Annales
            </Link>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {subjectTitle}, session {year}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {paper.title}. {criteria ? `${parts.length} exercices` : `${questions.length + paper.outdated} questions`} en {duration}. Moyenne au concours : {decimal(paper.mean, 2)}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hidden && (
              <button type="button" onClick={() => setHidden(false)} className={secondary}>
                <Eye className="h-4 w-4" /> Afficher le sujet ici
              </button>
            )}
            {!beside && (
              <a href={pdf} target="_blank" rel="noreferrer" className={secondary}>
                <ExternalLink className="h-4 w-4" /> Ouvrir le sujet (PDF)
              </a>
            )}
            <button type="button" onClick={toggleClock} className={secondary}>
              {running ? <Square className="h-4 w-4" /> : <Timer className="h-4 w-4" />}
              {running ? (
                <span>
                  Arrêter, reste <span className="tabular-nums">{formatTime(remaining)}</span>
                </span>
              ) : (
                `Démarrer le chrono, ${duration}`
              )}
            </button>
            <PrintPdfButton label="Corrigé en PDF" running={`${subjectTitle}, session ${year} : corrigé`} />
          </div>
        </header>
        {over && (
          <p role="alert" className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm font-bold text-red-700 dark:text-red-300">
            Temps écoulé. Pose ton stylo, puis corrige-toi question par question.
          </p>
        )}

        <div className={beside ? "grid h-[calc(100dvh-8.5rem)] min-h-[32rem] grid-cols-2 gap-4 print:block print:h-auto" : ""}>
          {beside && <PaperFrame subject={subjectTitle} year={year} pdf={pdf} page={page} onHide={() => setHidden(true)} />}
          <div className={`${card} ${beside ? "min-h-0 overflow-y-auto overscroll-contain" : ""} print:overflow-visible print:rounded-none print:border-0`}>
            <article
              data-print="exercices"
              style={{ "--subject-ink": subjectInk(subjectId) } as React.CSSProperties}
              className="print-article min-w-0 p-4 sm:p-6"
            >
              <div className="print-title hidden">
                <p className="print-place">
                  <span>
                    {subjectTitle}, concours ATS {year}
                  </span>
                  <span>Corrigé</span>
                </p>
                <p className="text-xl font-bold">{paper.title}</p>
              </div>
              <Steps criteria={criteria} />
              {children}
              <Result paper={paper} marks={copy.marks} onZero={() => setMarks(copy.marks.replaceAll(NO_MARK, "0"))} />
              <p className="no-print mt-6 text-sm text-slate-600 dark:text-slate-400">
                Le sujet reste sur le site du concours. Ce corrigé a été écrit pour ce site
                {criteria ? ". Le jury donne aussi son propre exemple" : " : le concours n'en publie pas. Les remarques du jury sont résumées d'après"}{" "}
                {criteria ? "dans son" : "son"}{" "}
                <a href={paper.report} target="_blank" rel="noreferrer" className="underline hover:text-blue-600">
                  rapport
                </a>
                .
              </p>
              <ScrollHints />
            </article>
          </div>
        </div>
      </div>
    </SolvedContext.Provider>
  );
}

function Steps({ criteria }: { criteria: boolean }) {
  const steps = [
    ["Fais le sujet sur papier.", "En entier avec le chrono, ou une partie à la fois."],
    [
      "Ouvre chaque corrigé et donne-toi les points.",
      criteria ? "« Moitié » : c'est fait, mais en partie ou maladroitement." : "« Moitié » : bonne méthode, mais une erreur ou une justification manque.",
    ],
    ["Regarde quoi revoir.", "En bas, tes points perdus sont rangés par chapitre."],
  ];
  return (
    <ol className="no-print mb-5 space-y-2.5">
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
  );
}

/** Note de l'élève et chapitres à revoir. */
function Result({ paper, marks, onZero }: { paper: SolvedPaper; marks: string; onZero: () => void }) {
  const questions = paper.parts.flatMap((part) => part.questions);
  const left = [...marks].filter((mark) => mark === NO_MARK).length;
  const review = chaptersToReview(questions, marks);
  const word = itemWord(paper.criteria);
  const plural = questions.length - left > 1 ? "s" : "";
  if (left === questions.length) return null;
  return (
    <section className="no-print mt-8 space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 sm:p-5" aria-label="Ton résultat">
      {left === 0 ? (
        <div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">{decimal(scoreOn20(marks))} / 20</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Note enregistrée.{" "}
            {paper.criteria
              ? "Le jury note chaque exercice sur 10. Ici, chaque critère vaut 2 points"
              : "Toutes les questions comptent pareil ici, car le concours ne publie pas son barème"}{" "}
            : c&apos;est une estimation. Moyenne des candidats : {decimal(paper.mean, 2)}.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">
              {questions.length - left} {word.toLowerCase()}
              {plural} {paper.criteria ? "noté" : "notée"}
              {plural} sur {questions.length}.
            </strong>{" "}
            {paper.criteria ? "Note-les tous" : "Note-les toutes"} pour avoir ta note sur 20.
          </p>
          <button type="button" onClick={onZero} className="py-2 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
            {left === 1 ? `Mettre 0 ${paper.criteria ? "au dernier" : "à la dernière"}` : `Mettre 0 aux ${left} autres`}
          </button>
        </div>
      )}
      {review.length > 0 ? (
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">À revoir en premier</h2>
          <ul className="mt-1 divide-y divide-slate-200 dark:divide-slate-700">
            {review.map(({ chapter, questions: missed }) => {
              const [subjectId, chapterId] = chapter.split("/");
              return (
                <li key={chapter} className="py-2.5 text-sm">
                  <Link href={courseHref(missed[0].course)} className="font-semibold text-blue-700 dark:text-sky-300 hover:underline">
                    {getChapterById(subjectId, chapterId)?.title}
                  </Link>
                  <span className="text-slate-600 dark:text-slate-400"> ({getSubjectById(subjectId)?.shortTitle})</span>
                  <span className="block text-slate-700 dark:text-slate-300">{questionList(paper.parts, missed, word)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        left === 0 && <p className="text-sm text-slate-700 dark:text-slate-300">Tout est juste. Refais un autre sujet.</p>
      )}
    </section>
  );
}
