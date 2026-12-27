"use client";

import React, { useState } from "react";
import { Gauge, ListChecks, Sparkles, type LucideIcon } from "lucide-react";
import { chosenChapters, modeOf, nameChapters, type AgentChoice, type ProgramMode } from "@/lib/agent-choice";
import ChapterPicker from "./ChapterPicker";

const PROGRAMS: Record<ProgramMode, { label: string; text: string; Icon: LucideIcon }> = {
  check: { label: "Faire le point", text: "Douze questions simples pour situer ton niveau", Icon: Gauge },
  agent: { label: "L'agent choisit", text: "Tes cartes à revoir, tes erreurs et les chapitres à avancer", Icon: Sparkles },
  chapters: { label: "Mes chapitres", text: "La séance ne porte que sur les chapitres que tu coches", Icon: ListChecks },
};
/** La première fois, il n'y a encore ni carte à revoir ni erreur. */
const FIRST_AGENT = "Un chapitre à découvrir : la fiche, des cartes, puis des questions";

interface ProgramChoiceProps {
  choice: AgentChoice;
  onChange: (choice: AgentChoice) => void;
  /** Aucun chapitre travaillé : « Faire le point » est proposé en premier. */
  beginner: boolean;
  session: number;
  levels: Map<string, number>;
}

/** Programme de la séance : faire le point (la première fois), laisser l'agent choisir, ou cocher ses chapitres. */
export default function ProgramChoice({ choice, onChange, beginner, session, levels }: ProgramChoiceProps) {
  const [picking, setPicking] = useState(false);
  const mode = modeOf(choice, beginner, session);
  const chosen = chosenChapters(choice, session);
  const modes: ProgramMode[] = beginner ? ["check", "agent", "chapters"] : ["agent", "chapters"];

  const select = (id: ProgramMode) => {
    // Rien de coché, ou deuxième clic : la fenêtre s'ouvre. Le choix change dès la première case.
    if (id === "chapters" && (chosen.length === 0 || mode === id)) setPicking(true);
    else onChange({ ...choice, mode: id });
  };

  return (
    <div className="space-y-2.5">
      <div role="group" aria-label="Programme de la séance" className={`grid gap-2.5 ${beginner ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {modes.map((id) => {
          const active = mode === id;
          const { label, text, Icon } = PROGRAMS[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => select(id)}
              className={`relative flex items-start gap-3 rounded-xl border-2 p-3.5 pr-11 text-left cursor-pointer transition-colors ${
                active
                  ? "border-blue-600 dark:border-sky-400 bg-blue-50/60 dark:bg-sky-950/40"
                  : "border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-sky-400"
              } ${beginner ? "sm:flex-col sm:gap-2 sm:pr-3.5" : ""}`}
            >
              <Icon className={`w-5 h-5 mt-px shrink-0 ${active ? "text-blue-600 dark:text-sky-400" : "text-slate-400 dark:text-slate-500"}`} />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-white">{label}</span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">{id === "agent" && beginner ? FIRST_AGENT : text}</span>
              </span>
              <span
                aria-hidden="true"
                className={`absolute right-3.5 top-3.5 w-5 h-5 rounded-full border flex items-center justify-center ${
                  active ? "bg-blue-600 border-blue-600" : "border-slate-400 dark:border-slate-500"
                }`}
              >
                {active && <span className="w-2 h-2 rounded-full bg-[#fff]" />}
              </span>
            </button>
          );
        })}
      </div>
      {mode === "chapters" && (
        <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-3 text-sm">
          <p className="min-w-0 text-slate-700 dark:text-slate-300">{nameChapters(chosen, session)}</p>
          <button type="button" onClick={() => setPicking(true)} className="shrink-0 font-bold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
            Modifier
          </button>
        </div>
      )}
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
