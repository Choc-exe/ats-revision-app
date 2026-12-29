"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import { Check, Minus, X } from "lucide-react";
import type { SessionAnswer } from "./SessionRun";

type Result = SessionAnswer["result"];
export type Tally = Record<Result, number>;

export const totalOf = (tally: Tally) => tally.right + tally.wrong + tally.skipped;

/** La couleur ne suffit jamais à elle seule : chaque résultat a aussi une icône, un mot et une hauteur de barre. */
const RESULTS: { id: Result; words: [string, string]; fill: string; badge: string; height: string; Icon: typeof Check }[] = [
  {
    id: "right",
    words: ["juste", "justes"],
    fill: "bg-emerald-600",
    badge: "bg-emerald-600 text-white",
    height: "100%",
    Icon: Check,
  },
  {
    id: "wrong",
    words: ["fausse", "fausses"],
    fill: "bg-missed",
    badge: "bg-missed text-white",
    height: "55%",
    Icon: X,
  },
  {
    id: "skipped",
    words: ["passée", "passées"],
    fill: "bg-slate-400 dark:bg-slate-500",
    badge: "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200",
    height: "20%",
    Icon: Minus,
  },
];
const resultOf = (id: Result) => RESULTS.find((result) => result.id === id)!;
const wordOf = (id: Result, count: number) => resultOf(id).words[count > 1 ? 1 : 0];

/** « 3 justes, 2 fausses, 1 passée », sans les résultats absents. */
const describe = (tally: Tally, ids: Result[] = ["right", "wrong", "skipped"]) =>
  ids
    .filter((id) => tally[id] > 0)
    .map((id) => `${tally[id]} ${wordOf(id, tally[id])}`)
    .join(", ");

/* ---- Animation : la séance se rejoue, question après question ---- */

const REPLAY_START = 250;
const REPLAY_TIME = 1300;
/** Avance vite au début, ralentit à la fin. L'inverse donne le moment où une question est atteinte. */
const ease = (time: number) => 1 - (1 - time) ** 2;
const timeOf = (share: number) => 1 - Math.sqrt(1 - share);

/** Nombre de questions déjà rejouées, de 0 à « count ». Va tout de suite à la fin si l'élève refuse les animations. */
function useReplay(count: number, onEnd: () => void): number {
  const [played, setPlayed] = useState(0);
  const end = useRef(onEnd);
  useEffect(() => {
    const finish = () => {
      setPlayed(count);
      end.current();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    const start = performance.now() + REPLAY_START;
    let frame = requestAnimationFrame(function step(now) {
      const time = Math.max(0, (now - start) / REPLAY_TIME);
      if (time >= 1) return finish();
      setPlayed(count * ease(time));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [count]);
  return played;
}

function tallyUntil(answers: Pick<SessionAnswer, "result">[], played: number): Tally {
  const tally: Tally = { right: 0, wrong: 0, skipped: 0 };
  answers.forEach(({ result }, index) => {
    tally[result] += Math.min(1, Math.max(0, played - index));
  });
  return tally;
}

/** Vrai dès que l'élément est arrivé une première fois à l'écran. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, seen };
}

/* ---- Anneau ---- */

const OUTER = 49;
const INNER = 40;
/** Le contour, de la même couleur, arrondit les coins de chaque part. */
const ROUNDING = 2.5;
const GAP = 1.4;

/** Part d'anneau, du tour « from » au tour « to » (de 0 à 1, en partant du haut). */
function sector(from: number, to: number): string {
  const margin = (ROUNDING + GAP) / 2 / (Math.PI * (OUTER + INNER));
  const middle = (from + to) / 2;
  const start = Math.min(from + margin, middle);
  const end = Math.max(to - margin, middle);
  const point = (share: number, radius: number) => {
    const angle = 2 * Math.PI * share;
    return `${(50 + radius * Math.sin(angle)).toFixed(2)} ${(50 - radius * Math.cos(angle)).toFixed(2)}`;
  };
  const outer = OUTER - ROUNDING / 2;
  const inner = INNER + ROUNDING / 2;
  const large = end - start > 0.5 ? 1 : 0;
  return `M${point(start, outer)} A${outer} ${outer} 0 ${large} 1 ${point(end, outer)} L${point(end, inner)} A${inner} ${inner} 0 ${large} 0 ${point(start, inner)} Z`;
}

function Arc({ from, to, color }: { from: number; to: number; color: string }) {
  if (to <= from) return null;
  // Un tour complet ne peut pas se dessiner avec un arc : son début et sa fin se confondent.
  if (to - from > 0.9999) {
    return (
      <circle cx={50} cy={50} r={(OUTER + INNER) / 2} strokeWidth={OUTER - INNER} className={color} style={{ fill: "none" }} />
    );
  }
  return (
    <path d={sector(from, to)} strokeWidth={ROUNDING} strokeLinejoin="round" className={color} />
  );
}

const decimal = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Score de la séance : l'anneau se remplit de vert et de rouge, la part passée reste vide. */
export function Scoreboard({
  answers,
  onReplayed,
  markOf,
  children,
}: {
  answers: Pick<SessionAnswer, "result">[];
  onReplayed: () => void;
  /** Note sur 20 à écrire au centre, à la place du pourcentage. */
  markOf?: (tally: Tally) => number;
  /** Texte sous les trois nombres. */
  children?: React.ReactNode;
}) {
  const total = answers.length;
  const now = tallyUntil(answers, useReplay(total, onReplayed));
  const final = tallyUntil(answers, total);
  const right = now.right / total;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-x-10 gap-y-6">
      <p className="sr-only">
        {markOf ? `Note : ${decimal(markOf(final))} sur 20` : `${Math.round((100 * final.right) / total)} % de réussite`} : {describe(final)}.
      </p>
      <div className="relative w-44 h-44 shrink-0" aria-hidden>
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <Arc from={0} to={1} color="stroke-slate-200 dark:stroke-slate-800" />
          <Arc from={0} to={right} color="fill-emerald-600 stroke-emerald-600" />
          <Arc from={right} to={right + now.wrong / total} color="fill-missed stroke-missed" />
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <span className="text-[2.75rem] leading-none font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {markOf ? decimal(markOf(now)) : Math.round(100 * right)}
            {!markOf && <span className="text-xl font-bold text-slate-600 dark:text-slate-400">{"\u00a0%"}</span>}
          </span>
          <span className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-400">{markOf ? "sur 20" : "de réussite"}</span>
        </div>
      </div>
      <div className="w-full space-y-5">
        <ul className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800" aria-hidden>
          {RESULTS.map(({ id, badge, Icon }) => (
            <li key={id} className="flex flex-col items-center sm:items-start gap-1.5 px-2 sm:px-5 sm:first:pl-0">
              <span className="flex items-center gap-2.5">
                <span className={`w-6 h-6 grid place-content-center rounded-md ${badge}`}>
                  <Icon className="w-3.5 h-3.5" strokeWidth={3.5} />
                </span>
                <span className="text-3xl leading-none font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {Math.round(now[id])}
                </span>
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-400">{wordOf(id, final[id])}</span>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}

/* ---- Questions dans l'ordre ---- */

/** Au-delà, les barres passent sur une deuxième ligne : elles restent visibles sur un téléphone. */
const PER_LINE = 50;
/** Part de la largeur laissée au vide entre deux barres. */
const SPACING = 42;

function bestStreak(answers: SessionAnswer[]): number {
  let best = 0;
  let current = 0;
  for (const { result } of answers) {
    current = result === "right" ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

/** Une barre par question, dans l'ordre : haute si elle est juste, moyenne si elle est fausse, basse si elle est passée. */
export const AnswerStrip = memo(function AnswerStrip({ answers }: { answers: SessionAnswer[] }) {
  const [pointed, setPointed] = useState<number | null>(null);
  const lines = Math.ceil(answers.length / PER_LINE);
  const columns = Math.ceil(answers.length / lines);
  const streak = bestStreak(answers);
  const current = pointed === null ? undefined : answers[pointed];
  const point = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * columns);
    const line = Math.floor(((event.clientY - box.top) / box.height) * lines);
    const index = line * columns + column;
    setPointed(index in answers ? index : null);
  };
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Question par question</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {current
            ? `Question ${pointed! + 1}, ${current.group}\u00a0: ${wordOf(current.result, 1)}`
            : streak > 1 && `Meilleure série\u00a0: ${streak} justes d'affilée`}
        </p>
      </div>
      <div
        role="img"
        aria-label={`${answers.length} questions dans l'ordre : ${describe(tallyUntil(answers, answers.length))}`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setPointed(null)}
        className="mt-3 grid gap-y-2"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          columnGap: `${SPACING / columns}%`,
          maxWidth: `${columns * 2.6}rem`,
        }}
      >
        {answers.map(({ result }, index) => {
          const { fill, height } = resultOf(result);
          return (
            <span key={index} className="h-10 flex items-end">
              <span
                className={`answer-bar w-full rounded-[0.1875rem] transition-opacity ${fill} ${
                  pointed === null || pointed === index ? "" : "opacity-40"
                }`}
                style={{ height, animationDelay: `${REPLAY_START + REPLAY_TIME * timeOf(index / answers.length)}ms` }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
});

/* ---- Barres par partie ou par difficulté ---- */

export interface Group extends Tally {
  name: string;
  href?: string;
}

/** Une barre par ligne : la part juste, puis la part fausse. Ce qui reste vide a été passé. */
export function GroupBars({
  title,
  groups,
  ready,
  action,
}: {
  title: string;
  groups: Group[];
  /** Les barres attendent la fin de l'animation du score. */
  ready: boolean;
  action?: (group: Group) => React.ReactNode;
}) {
  const { ref, seen } = useSeen<HTMLUListElement>();
  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
      <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{title}</h2>
      <ul ref={ref} className={`mt-4 space-y-5 ${seen && ready ? "bars-running" : ""}`}>
        {groups.map((group, index) => {
          const total = totalOf(group);
          const missed = describe(group, ["wrong", "skipped"]);
          return (
            <li key={group.name}>
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="min-w-0 font-semibold text-slate-900 dark:text-white">{group.name}</span>
                <span className="shrink-0 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-white">{group.right}</strong> sur {total}
                </span>
              </div>
              <div aria-hidden className="mt-2 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="result-bar h-full flex gap-0.5" style={{ animationDelay: `${index * 90}ms` }}>
                  {(["right", "wrong"] as const).map(
                    (id) =>
                      group[id] > 0 && (
                        <span
                          key={id}
                          className={`rounded-[0.1875rem] ${resultOf(id).fill}`}
                          style={{ width: `${(100 * group[id]) / total}%` }}
                        />
                      )
                  )}
                </div>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 text-xs text-slate-600 dark:text-slate-400">
                <span>{missed || "Tout est juste"}</span>
                {action?.(group)}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
