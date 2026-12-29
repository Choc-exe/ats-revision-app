"use client";

import React, { useEffect, useRef } from "react";
import type { ReadingContext } from "@/types/pedagogy";

/** Passage souligné, « __mots__ », ou trou numéroté, « [12] ». */
const MARKS = /(__.+?__|\[\d+\])/;
const CURRENT = "rounded bg-blue-100 dark:bg-sky-900/70 px-1 font-bold text-blue-900 dark:text-sky-100";

interface ReadingTextProps {
  context: ReadingContext;
  /** Question posée : le passage qu'elle cite est surligné. */
  question: string;
  folded?: boolean;
  className?: string;
}

/** Texte anglais à lire avant de répondre. Le trou ou le passage en question est mis en valeur. */
export default function ReadingText({ context, question, folded = false, className = "" }: ReadingTextProps) {
  const box = useRef<HTMLDetailsElement>(null);

  // À côté de la question, un long texte défile tout seul jusqu'au passage visé.
  useEffect(() => {
    const mark = box.current?.querySelector<HTMLElement>("[data-mark]");
    if (box.current && mark && box.current.scrollHeight > box.current.clientHeight + 4) {
      box.current.scrollTop = mark.offsetTop - box.current.clientHeight / 2;
    }
  }, [context, question]);

  const piece = (text: string, index: number) => {
    const blank = text.match(/^\[(\d+)\]$/)?.[1];
    if (blank) {
      const current = Number(blank) === context.blank;
      return (
        <span key={index} data-mark={current || undefined} className={`whitespace-nowrap ${current ? CURRENT : ""}`}>
          ({blank}) ……
        </span>
      );
    }
    if (!text.startsWith("__")) return text;
    const words = text.slice(2, -2);
    const current = question.toLowerCase().includes(words.toLowerCase());
    return (
      <span key={index} data-mark={current || undefined} className={`underline underline-offset-4 ${current ? CURRENT : ""}`}>
        {words}
      </span>
    );
  };

  return (
    <details
      ref={box}
      open={!folded}
      className={`relative rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-800 dark:text-slate-200 leading-relaxed ${className}`}
    >
      <summary className="font-bold cursor-pointer">{context.title}</summary>
      {context.text.split("\n\n").map((paragraph, index) => (
        <p key={index} lang="en" className="mt-3">
          {paragraph.split(MARKS).map(piece)}
        </p>
      ))}
    </details>
  );
}
