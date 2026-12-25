"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Sparkles,
  X,
  Copy,
  Check,
  Wand2,
} from "lucide-react";
import type { ChapterTabId } from "@/components/layout/ChapterWorkspace";

interface AiPromptAssistantProps {
  subjectId: string;
  subjectTitle: string;
  chapterNumber: string;
  chapterTitle: string;
  activeTab: ChapterTabId;
}

type HelpMode =
  | "explain"
  | "derivation"
  | "example"
  | "traps"
  | "quiz";

type DepthLevel = "beginner" | "ats" | "advanced";

const SUBJECT_PROFILES: Record<
  string,
  {
    role: string;
    guidelines: string;
  }
> = {
  "physique-chimie": {
    role: "Professeur de Physique-Chimie en prépa ATS",
    guidelines:
      "Conventions françaises (récepteur/générateur), unités SI, homogénéité et bilans explicites.",
  },
  mathematiques: {
    role: "Professeur de Mathématiques en prépa ATS",
    guidelines:
      "Hypothèses des théorèmes explicites, étapes de calcul détaillées, rigueur de rédaction.",
  },
  sii: {
    role: "Professeur de SII en prépa ATS",
    guidelines:
      "Notations ATS (SLCI, Laplace p, torseurs avec point et base, chaînes fonctionnelles).",
  },
  informatique: {
    role: "Professeur d'Informatique en prépa ATS",
    guidelines:
      "Python impératif programme ATS, cas limites, invariant de boucle et complexité.",
  },
  "francais-philosophie": {
    role: "Professeur de Lettres-Philo en prépa ATS",
    guidelines:
      "Méthode concours ATS (contraction/dissertation), concepts précis et références exactes.",
  },
  anglais: {
    role: "Professeur d'Anglais en prépa ATS",
    guidelines:
      "Grammaire et lexique scientifique/industriel avec exemples concrets et faux-amis.",
  },
};

const HELP_MODES: Array<{
  id: HelpMode;
  label: string;
  instruction: string;
}> = [
  {
    id: "explain",
    label: "Expliquer simplement",
    instruction:
      "Donne l'intuition puis relie au formalisme du cours.",
  },
  {
    id: "derivation",
    label: "Détailler un calcul",
    instruction:
      "Détaille la démonstration ou le calcul étape par étape sans rien sauter.",
  },
  {
    id: "example",
    label: "Exemple ATS",
    instruction:
      "Propose un exercice court niveau Concours ATS avec sa correction rédigée.",
  },
  {
    id: "traps",
    label: "Pièges de khôlle",
    instruction:
      "Liste les erreurs fréquentes sur ce point et comment les éviter.",
  },
  {
    id: "quiz",
    label: "Quiz (3 questions)",
    instruction:
      "Pose 3 questions progressives sans donner les réponses, puis attends mes réponses.",
  },
];

const DEPTH_LEVELS: Array<{
  id: DepthLevel;
  label: string;
  instruction: string;
}> = [
  {
    id: "beginner",
    label: "Base",
    instruction: "Niveau débutant, sans étape implicite.",
  },
  {
    id: "ats",
    label: "Prépa ATS",
    instruction: "Niveau Concours ATS, clair et rigoureux.",
  },
  {
    id: "advanced",
    label: "Oral / Khôlle",
    instruction: "Niveau approfondi pour oral de khôlle et écrit.",
  },
];

const TAB_LABELS: Record<ChapterTabId, string> = {
  cours: "Cours",
  synthese: "Fiche",
  flashcards: "Cartes",
  qcm: "QCM",
  exercices: "Exercices et DS",
};

export default function AiPromptAssistant({
  subjectId,
  subjectTitle,
  chapterNumber,
  chapterTitle,
  activeTab,
}: AiPromptAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [sections, setSections] = useState<string[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>("Tout le chapitre");
  const [helpMode, setHelpMode] = useState<HelpMode>("explain");
  const [depth, setDepth] = useState<DepthLevel>("ats");
  const [userNote, setUserNote] = useState("");
  const [copied, setCopied] = useState(false);

  const handleOpen = () => {
    if (typeof window !== "undefined") {
      const sel = window.getSelection()?.toString().trim();
      if (sel && sel.length >= 4 && sel.length <= 1200) {
        setUserNote(sel);
      }

      const headings = Array.from(
        document.querySelectorAll("article h2, article h3")
      )
        .filter((el) => !el.closest(".hidden"))
        .map((el) => el.textContent?.trim() || "")
        .filter((t) => t.length > 0);

      const uniqueHeadings = Array.from(new Set(headings)).slice(0, 18);
      setSections(uniqueHeadings);
      if (
        uniqueHeadings.length > 0 &&
        selectedSection !== "Tout le chapitre" &&
        !uniqueHeadings.includes(selectedSection)
      ) {
        setSelectedSection("Tout le chapitre");
      }
    }
    setCopied(false);
    setIsOpen(true);
  };

  useEffect(() => {
    setSelectedSection("Tout le chapitre");
  }, [chapterTitle]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const generatedPrompt = useMemo(() => {
    const profile =
      SUBJECT_PROFILES[subjectId] ?? {
        role: "Professeur en prépa ATS",
        guidelines: "Sois clair, rigoureux et adapté au Concours ATS.",
      };
    const modeObj = HELP_MODES.find((m) => m.id === helpMode) ?? HELP_MODES[0];
    const depthObj = DEPTH_LEVELS.find((d) => d.id === depth) ?? DEPTH_LEVELS[1];

    const lines: string[] = [
      `Tu es un ${profile.role}.`,
      "",
      `Contexte : ${subjectTitle} — Ch. ${chapterNumber} (${chapterTitle}) | ${TAB_LABELS[activeTab]} | Thème : ${selectedSection}`,
      `Demande : ${
        userNote.trim()
          ? userNote.trim()
          : `Je bloque sur « ${selectedSection} ».`
      }`,
      "",
      "Consignes :",
      `- ${modeObj.instruction}`,
      `- ${depthObj.instruction}`,
      `- ${profile.guidelines}`,
    ];

    if (helpMode !== "quiz") {
      lines.push("- Termine par 1 question courte pour tester ma compréhension.");
    }

    return lines.join("\n");
  }, [
    subjectId,
    subjectTitle,
    chapterNumber,
    chapterTitle,
    activeTab,
    selectedSection,
    helpMode,
    depth,
    userNote,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Silencieux si presse-papiers indisponible
    }
  };

  return (
    <>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpen}
        className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-colors cursor-pointer"
        title="Prépare une question sur ce chapitre, à copier dans l'IA de ton choix"
      >
        <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
        <span>Question pour une IA</span>
      </button>

      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Question à copier pour une IA</span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {chapterNumber}. {chapterTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Thème */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Thème
              </label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Tout le chapitre">Tout le chapitre</option>
                {sections.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Besoin */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Besoin
              </label>
              <div className="flex flex-wrap gap-2">
                {HELP_MODES.map((mode) => {
                  const active = helpMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setHelpMode(mode.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:border-sky-400 dark:text-sky-300"
                          : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Niveau */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Niveau
              </label>
              <div className="flex flex-wrap gap-2">
                {DEPTH_LEVELS.map((lvl) => {
                  const active = depth === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setDepth(lvl.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white dark:bg-sky-500 dark:border-sky-500 dark:text-slate-950"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Question / Passage */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Question ou passage (optionnel)
                </label>
                {userNote && (
                  <button
                    type="button"
                    onClick={() => setUserNote("")}
                    className="text-[11px] font-semibold text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="Surligne un passage du cours avant d'ouvrir, ou écris ta question..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Aperçu + Copier */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Prompt prêt à copier
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                    copied
                      ? "bg-emerald-600 text-white"
                      : "bg-blue-600 hover:bg-blue-500 text-white"
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copier</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs font-mono text-slate-800 dark:text-slate-200 max-h-44 overflow-y-auto leading-relaxed">
                {generatedPrompt}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
