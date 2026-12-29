"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { ignoreShortcut } from "@/components/modules/QuestionCard";
import { LETTERS, type OfficialPaper } from "@/lib/annales-anglais";

const Row = memo(function Row({
  index,
  number,
  value,
  active,
  onPick,
}: {
  index: number;
  number: number;
  value: string;
  active: boolean;
  onPick: (index: number, letter: string) => void;
}) {
  return (
    <li
      data-active={active || undefined}
      className={`flex scroll-my-24 items-center gap-2.5 rounded-xl py-1 pl-1 pr-1.5 ${active ? "bg-blue-100/70 dark:bg-sky-950/60" : ""}`}
    >
      <span className="w-8 shrink-0 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-white">{number}</span>
      <div role="group" aria-label={`Question ${number}`} className="grid flex-1 grid-cols-4 gap-1.5">
        {LETTERS.map((letter) => (
          <button
            key={letter}
            type="button"
            aria-pressed={value === letter}
            onClick={() => onPick(index, letter)}
            className={`h-11 rounded-lg border text-sm font-bold cursor-pointer lg:h-8 ${
              value === letter
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 dark:hover:border-sky-400"
            }`}
          >
            {letter}
          </button>
        ))}
      </div>
    </li>
  );
});

interface AnswerGridProps {
  paper: OfficialPaper;
  answers: string;
  onChange: (answers: string) => void;
  /** Une seule colonne, à côté du sujet. */
  narrow: boolean;
}

/** Feuille de réponses : une ligne par question. Au clavier, A, B, C ou D répond et passe à la suivante. */
export default function AnswerGrid({ paper, answers, onChange, narrow }: AnswerGridProps) {
  const [active, setActive] = useState(() => Math.max(0, answers.indexOf(".")));
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(answers);
  latest.current = answers;

  const pick = useCallback(
    (index: number, letter: string) => {
      const same = latest.current[index] === letter;
      // Un second appui sur la même lettre efface la réponse.
      const next = latest.current.slice(0, index) + (same ? "." : letter) + latest.current.slice(index + 1);
      onChange(next);
      setActive(same ? index : Math.min(index + 1, next.length - 1));
    },
    [onChange]
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (ignoreShortcut(event)) return;
      const letter = event.key.toLowerCase();
      if (LETTERS.includes(letter)) {
        if (latest.current[active] === letter) setActive(Math.min(active + 1, latest.current.length - 1));
        else pick(active, letter);
      } else if (event.key === "ArrowDown") setActive(Math.min(active + 1, latest.current.length - 1));
      else if (event.key === "ArrowUp") setActive(Math.max(active - 1, 0));
      else if ((event.key === "Backspace" || event.key === "Delete") && latest.current[active] !== ".") {
        pick(active, latest.current[active]);
      } else return;
      event.preventDefault();
      // La ligne suivante reste visible, sans toucher à la page du sujet.
      requestAnimationFrame(() => box.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" }));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, pick]);

  let index = -1;
  return (
    <div ref={box} className="space-y-4">
      {paper.parts.map((part) => (
        <section key={part.title} aria-label={part.title}>
          <h2 className="px-1 pb-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">{part.title}</h2>
          <ol className={narrow ? "" : "grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3"}>
            {part.answers.map((_, rank) => {
              index++;
              return (
                <Row
                  key={index}
                  index={index}
                  number={part.from + rank}
                  value={answers[index]}
                  active={index === active}
                  onPick={pick}
                />
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
