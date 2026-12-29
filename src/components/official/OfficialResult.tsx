"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GroupBars, Scoreboard, type Group, type Tally } from "@/components/agent/ResultCharts";
import { pointScores, POINTS, scoreOf, statusOf, type OfficialItem, type OfficialPaper } from "@/lib/annales-anglais";
import { pointLabel } from "@/lib/english";
import Correction from "./Correction";
import PaperFrame, { useCanEmbed } from "./PaperFrame";

/** Au plus trois points à retravailler : une séance reste courte. */
const WEAK_COUNT = 3;
const markOf = ({ right, wrong, skipped }: Tally) =>
  Math.max(0, (20 * (right * POINTS.right + wrong * POINTS.wrong)) / ((right + wrong + skipped) * POINTS.right || 1));

interface OfficialResultProps {
  paper: OfficialPaper;
  items: OfficialItem[];
  answers: string;
  /** Boutons placés sous la note. */
  children: React.ReactNode;
}

/** Note, réussite par partie et par point de langue, puis le corrigé à côté du sujet. */
export default function OfficialResult({ paper, items, answers, children }: OfficialResultProps) {
  const [replayed, setReplayed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const beside = useCanEmbed() && !hidden;
  const { points, max } = scoreOf(items, answers);

  const results = useMemo(
    () =>
      items.map((item, index) => {
        const status = statusOf(item, answers[index]);
        return { result: status === "blank" ? ("skipped" as const) : status, part: item.part, point: item.point };
      }),
    [items, answers]
  );
  const groupsBy = (names: string[], nameOf: (entry: (typeof results)[number]) => string | undefined): Group[] =>
    names.map((name) => {
      const group: Group = { name, right: 0, wrong: 0, skipped: 0 };
      results.forEach((entry) => {
        if (nameOf(entry) === name) group[entry.result]++;
      });
      return group;
    });

  const parts = groupsBy(paper.parts.map((part) => part.title), (entry) => entry.part);
  const ranking = pointScores(items, answers);
  const byPoint = groupsBy(ranking.map(({ point }) => pointLabel(point)), (entry) => entry.point && pointLabel(entry.point));
  const weak = ranking.filter(({ right, total }) => right < total).slice(0, WEAK_COUNT);
  const mean = paper.mean.toLocaleString("fr-FR", { minimumFractionDigits: 2 });
  const line = "text-sm text-slate-600 dark:text-slate-400";

  return (
    <>
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        <Scoreboard answers={results} onReplayed={() => setReplayed(true)} markOf={markOf}>
          <div className="space-y-1">
            <p className={line}>
              {String(points).replace("-", "−")} points sur {max}, avec le barème du concours{"\u00a0"}: +3, −1, 0.
            </p>
            <p className={line}>
              Moyenne des candidats en {paper.year}
              {"\u00a0"}: <strong className="text-slate-900 dark:text-white">{mean}</strong> sur 20 (rapport du jury).
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {weak.length > 0 && (
              <Link
                href={`/entrainement-anglais?points=${weak.map(({ point }) => point).join(",")}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                M&apos;entraîner sur mes points faibles <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {children}
          </div>
        </Scoreboard>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <GroupBars title="Par point de langue, du plus faible au plus fort" groups={byPoint} ready={replayed} />
        <GroupBars title="Par partie du sujet" groups={parts} ready={replayed} />
      </div>

      <section aria-label="Corrigé" className="space-y-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Corrigé, question par question</h2>
          <p className={line}>
            Il a été écrit pour ce site{"\u00a0"}: le concours ne publie pas les bonnes réponses. Garde le sujet sous les yeux
            pour relire chaque question.
          </p>
        </div>
        <div className={beside ? "grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-4" : ""}>
          {beside && (
            <div className="sticky top-4 grid h-[calc(100dvh-2rem)]">
              <PaperFrame subject="Anglais" year={paper.year} pdf={paper.pdf} onHide={() => setHidden(true)} />
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-5">
            <Correction items={items} answers={answers} />
          </div>
        </div>
      </section>
    </>
  );
}
