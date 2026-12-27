"use client";

import React, { useState } from "react";
import { chosenChapters, modeOf, nameChapters, type AgentChoice, type ProgramMode } from "@/lib/agent-choice";
import ChapterPicker from "./ChapterPicker";

const LABELS: Record<ProgramMode, string> = {
  check: "Faire le point",
  agent: "L'agent choisit",
  chapters: "Mes chapitres",
};

/** Sur la carte bleue de l'accueil, ou sur un panneau blanc. */
const TONES = {
  blue: { group: "bg-black/20", active: "bg-[#fff] text-blue-700", idle: "text-white hover:bg-white/15", text: "text-white", link: "text-white" },
  plain: {
    group: "bg-slate-200/70 dark:bg-slate-800",
    active: "bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-300",
    idle: "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white",
    text: "text-slate-600 dark:text-slate-400",
    link: "text-blue-700 dark:text-sky-300",
  },
};

/** Trois choix demandent plus de place : ils suivent la largeur de leur carte, pas celle de l'écran. */
const SIZES = {
  two: { group: "sm:inline-grid", item: "sm:px-4 sm:text-sm sm:whitespace-nowrap" },
  three: {
    group: "@min-[26.5rem]:inline-grid",
    item: "@min-[26.5rem]:px-4 @min-[26.5rem]:text-sm @min-[26.5rem]:whitespace-nowrap",
  },
};

interface ProgramChoiceProps {
  choice: AgentChoice;
  onChange: (choice: AgentChoice) => void;
  /** Aucun chapitre travaillé : « Faire le point » est proposé en premier. */
  beginner: boolean;
  session: number;
  levels: Map<string, number>;
  tone: keyof typeof TONES;
}

/** Programme de la séance : faire le point (la première fois), laisser l'agent choisir, ou cocher ses chapitres. */
export default function ProgramChoice({ choice, onChange, beginner, session, levels, tone }: ProgramChoiceProps) {
  const [picking, setPicking] = useState(false);
  const mode = modeOf(choice, beginner, session);
  const chosen = chosenChapters(choice, session);
  const style = TONES[tone];
  const modes: ProgramMode[] = beginner ? ["check", "agent", "chapters"] : ["agent", "chapters"];
  const size = SIZES[beginner ? "three" : "two"];

  const select = (id: ProgramMode) => {
    // Rien de coché pour l'instant : la fenêtre s'ouvre, et le choix change dès la première case.
    if (id === "chapters" && chosen.length === 0) setPicking(true);
    else onChange({ ...choice, mode: id });
  };

  return (
    <div className="space-y-3">
      <div className="@container">
        <div role="group" aria-label="Programme de la séance" className={`grid auto-cols-fr grid-flow-col gap-1 rounded-xl p-1 ${size.group} ${style.group}`}>
          {modes.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => select(id)}
              className={`rounded-lg px-1 py-2 text-[0.8125rem] font-bold cursor-pointer ${size.item} ${mode === id ? style.active : style.idle}`}
            >
              {LABELS[id]}
            </button>
          ))}
        </div>
      </div>
      <p className={`text-balance text-sm ${tone === "blue" ? "sm:text-base" : ""} ${style.text}`}>
        {mode === "check" && "Douze questions simples pour situer ton niveau, environ 15 min."}
        {mode === "agent" &&
          (beginner
            ? "Il te fait découvrir un chapitre : la fiche, des cartes, puis des questions."
            : "Il prend tes cartes à revoir, tes erreurs et les chapitres à avancer.")}
        {mode === "chapters" && (
          <>
            {nameChapters(chosen, session)}.{" "}
            <button type="button" onClick={() => setPicking(true)} className={`font-bold underline underline-offset-2 cursor-pointer ${style.link}`}>
              Modifier
            </button>
          </>
        )}
      </p>
      {picking && (
        <ChapterPicker
          chosen={chosen}
          onChange={(chapters) => onChange({ ...choice, mode: "chapters", chapters })}
          onClose={() => setPicking(false)}
          session={session}
          levels={levels}
        />
      )}
    </div>
  );
}
