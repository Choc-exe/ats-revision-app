"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BookOpen, CircleHelp, Quote, Settings2, Sparkles, X } from "lucide-react";
import {
  chapterLevel,
  getChapterResults,
  getDsRecords,
  getMistakesBook,
  getSrsRecords,
  type MistakeRecord,
} from "@/lib/srs-storage";
import type { ChapterTabId } from "@/components/layout/ChapterWorkspace";
import { getSelectedRange, getSource, readHeading, readPassage, type Passage } from "@/lib/selection";
import { toPlainText } from "@/lib/plain-text";
import MathText from "@/components/mdx/MathText";
import AiLinks from "@/components/pedagogy/AiLinks";
import SelectionButton from "@/components/pedagogy/SelectionButton";

interface AiPromptAssistantProps {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
  activeTab?: ChapterTabId;
  showFloating?: boolean;
}

type HelpMode =
  | "explain"
  | "derivation"
  | "hint"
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
    role: "Professeur Agrégé de Physique-Chimie en prépa ATS",
    guidelines:
      "Conventions françaises (récepteur/générateur), unités SI, vérification systématique de l'homogénéité et des ordres de grandeur.",
  },
  mathematiques: {
    role: "Professeur Agrégé de Mathématiques en prépa ATS",
    guidelines:
      "Hypothèses des théorèmes explicitées, étapes de calcul détaillées sans saut, rigueur de rédaction de concours.",
  },
  sii: {
    role: "Professeur Agrégé de SII en prépa ATS",
    guidelines:
      "Notations ATS normalisées (SLCI, variable de Laplace p, torseurs avec point de réduction et base de projection, chaînes fonctionnelles).",
  },
  informatique: {
    role: "Professeur d'Informatique en prépa ATS",
    guidelines:
      "Python impératif strict du programme ATS (boucles for/while, pas de récursivité, pas de listes par compréhension ni slices avancés), cas limites et complexité.",
  },
  "francais-philosophie": {
    role: "Professeur de Lettres-Philosophie en prépa ATS",
    guidelines:
      "Méthodologie concours ATS (contraction de texte fidèle à 120 mots ±10 %, problématisation rigoureuse), concepts précis sans inventer de citations.",
  },
  anglais: {
    role: "Professeur d'Anglais scientifique et technique en prépa ATS",
    guidelines:
      "Explications claires en français avec exemples en anglais technique/scientifique authentique et rappel des faux-amis.",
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
      "Commence par l'intuition concrète (analogie ou sens physique), puis relie-la rigoureusement au formalisme et aux formules du cours.",
  },
  {
    id: "derivation",
    label: "Détailler un calcul",
    instruction:
      "Détaille la démonstration ou le calcul étape par étape sans sauter d'intermédiaire, en justifiant chaque passage.",
  },
  {
    id: "hint",
    label: "Aide sans la réponse",
    instruction:
      "Ne donne pas la solution d'emblée : demande d'abord ce que j'ai essayé ou donne uniquement un premier indice minimal, puis guide-moi étape par étape.",
  },
  {
    id: "example",
    label: "Un exercice",
    instruction:
      "Propose un court exercice d'application réaliste de niveau Concours ATS sur ce point précis, suivi de sa correction rédigée.",
  },
  {
    id: "traps",
    label: "Pièges",
    instruction:
      "Liste les erreurs classiques sur cette notion (signes, hypothèses, unités, cas limites) et comment les repérer vite.",
  },
  {
    id: "quiz",
    label: "M'interroger",
    instruction:
      "Pose-moi des questions progressives une par une (attends ma réponse avant de corriger) pour tester ma maîtrise de cette partie.",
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
    instruction:
      "Repars des bases : vocabulaire simple, phrases courtes, aucune étape implicite.",
  },
  {
    id: "ats",
    label: "Prépa ATS",
    instruction:
      "Niveau attendu au Concours ATS : clair, structuré et rigoureux.",
  },
  {
    id: "advanced",
    label: "Oral / Khôlle",
    instruction:
      "Niveau exigeant type oral de khôlle : insiste sur les justifications, hypothèses limites et questions d'examinateur.",
  },
];

const TAB_LABELS: Record<ChapterTabId, string> = {
  cours: "Cours",
  synthese: "Fiche Synthèse",
  flashcards: "Flashcards",
  qcm: "QCM",
  exercices: "Exercices",
  ds: "DS Concours",
};

const WHOLE = "Tout le chapitre";

/**
 * Extrait uniquement la section ciblée du texte du cours lorsqu'un thème précis est sélectionné.
 */
function extractSectionExcerpt(courseText: string, sectionTitle: string): string {
  if (!courseText) return "";
  if (!sectionTitle || sectionTitle === WHOLE) {
    return courseText.slice(0, 3500).trim();
  }
  const normalizedTarget = sectionTitle.replace(/\s+/g, " ").trim().toLowerCase();
  const lines = courseText.split(/\r?\n/);
  const startIdx = lines.findIndex((line) =>
    line.toLowerCase().includes(normalizedTarget)
  );
  if (startIdx === -1) {
    return courseText.slice(0, 2200).trim();
  }
  const chunk: string[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    if (i > startIdx && /^#{1,2}\s/.test(lines[i])) break;
    chunk.push(lines[i]);
    if (chunk.join("\n").length >= 2400) break;
  }
  return chunk.join("\n").trim();
}

export default function AiPromptAssistant({
  subjectId,
  subjectTitle,
  chapterId,
  chapterNumber,
  chapterTitle,
  activeTab = "cours",
  showFloating = false,
}: AiPromptAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [sections, setSections] = useState<string[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>(WHOLE);
  const [helpMode, setHelpMode] = useState<HelpMode>("explain");
  const [depth, setDepth] = useState<DepthLevel>("ats");

  /** Passage surligné dans la page. */
  const [passage, setPassage] = useState<Passage | null>(null);
  const [userNote, setUserNote] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [courseText, setCourseText] = useState<string | null>(null);
  const [includeExcerpt, setIncludeExcerpt] = useState(false);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [includeMistakes, setIncludeMistakes] = useState(true);
  const [level, setLevel] = useState<number | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const open = (selected: Passage | null) => {
    const headings = [...(getSource()?.querySelectorAll("h2, h3") ?? [])]
      .map(readHeading)
      .filter((title) => title.length > 0 && title.length < 110);
    const unique = [...new Set(headings)].slice(0, 30);
    setSections(unique);
    setPassage(selected);
    if (selected) {
      setHelpMode("explain");
      setSelectedSection(selected.section && unique.includes(selected.section) ? selected.section : WHOLE);
    } else if (!unique.includes(selectedSection)) {
      setSelectedSection(WHOLE);
    }

    setMistakes(
      Object.values(getMistakesBook())
        .filter((m) => m.subjectId === subjectId && m.chapterId === chapterId)
        .sort((a, b) => b.lastFailedAt - a.lastFailedAt)
    );
    const cards = getSrsRecords();
    const own = Object.values(cards).filter((r) => r.subjectId === subjectId && r.chapterId === chapterId).length;
    const estimated = chapterLevel(subjectId, chapterId, Math.max(own, 15), cards, getChapterResults(), getDsRecords());
    setLevel(own > 0 || estimated > 0 ? estimated : null);

    setShowHelp(false);
    setIsOpen(true);

    if (courseText === null) {
      fetch(`/api/tuteur/${subjectId}/${chapterId}`)
        .then((res) => (res.ok ? res.json() : { course: "" }))
        .then((data: { course?: string }) => setCourseText(data.course ?? ""))
        .catch(() => setCourseText(""));
    }
  };

  /** Bouton « Agent IA » : reprend aussi le passage surligné, s'il y en a un. */
  const handleOpen = () => {
    const range = getSelectedRange();
    open(range && readPassage(range));
  };

  useEffect(() => {
    setSelectedSection(WHOLE);
    setCourseText(null);
    setPassage(null);
    setUserNote("");
    setIsOpen(false);
  }, [subjectId, chapterId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const generatedPrompt = useMemo(() => {
    const profile = SUBJECT_PROFILES[subjectId] ?? {
      role: "Professeur en classe préparatoire ATS",
      guidelines: "Reste rigoureux, clair et au niveau du Concours ATS.",
    };
    const modeObj = HELP_MODES.find((m) => m.id === helpMode) ?? HELP_MODES[0];
    const depthObj = DEPTH_LEVELS.find((d) => d.id === depth) ?? DEPTH_LEVELS[1];

    const lines: string[] = [
      `Tu es un ${profile.role}.`,
      "",
      `Contexte : ${subjectTitle} — Ch. ${chapterNumber} (${chapterTitle}) | Support : ${TAB_LABELS[activeTab]} | Thème : ${selectedSection}`,
    ];

    if (level !== null) {
      lines.push(`Mon niveau estimé sur ce chapitre : ${level}/100.`);
    }

    if (passage) {
      lines.push("", "Passage qui me pose problème (formules en LaTeX) :", '"""', passage.text, '"""');
    }

    if (userNote.trim()) {
      lines.push("", `Ma question : ${userNote.trim()}`);
    } else if (!passage) {
      lines.push(
        "",
        `Ma demande : Aide-moi à maîtriser « ${selectedSection} » dans ce chapitre.`
      );
    }

    lines.push(
      "",
      "Consignes :",
      `- ${modeObj.instruction}`,
      `- ${depthObj.instruction}`,
      `- ${profile.guidelines}`,
      "- Refais chaque calcul avant de l'écrire. Réponds en français de façon claire et structurée."
    );

    if (helpMode !== "quiz" && helpMode !== "hint") {
      lines.push(
        "- Termine par 1 question courte (avec correction à la fin) pour tester ma compréhension."
      );
    }

    if (includeMistakes && mistakes.length > 0) {
      lines.push(
        "",
        "Mes erreurs récentes sur ce chapitre (à cibler en priorité) :",
        ...mistakes
          .slice(0, 4)
          .map((m) => `- ${m.questionText} (Réponse attendue : ${m.correctAnswerText})`)
      );
    }

    if (includeExcerpt && courseText) {
      const excerpt = extractSectionExcerpt(courseText, selectedSection);
      if (excerpt) {
        lines.push("", "Extrait du cours de référence :", '"""', excerpt, '"""');
      }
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
    passage,
    userNote,
    level,
    includeMistakes,
    mistakes,
    includeExcerpt,
    courseText,
  ]);

  const placeholder = {
    explain: passage ? "Ce que tu ne comprends pas dans ce passage" : "La notion que tu ne comprends pas",
    derivation: "La formule ou l'étape à détailler",
    hint: "Colle l'énoncé et ce que tu as déjà essayé",
    example: "Un sous-thème précis, si tu veux",
    traps: "Un point qui te fait hésiter, si tu veux",
    quiz: "Une partie précise à réviser, si tu veux",
  }[helpMode];

  const label = "block text-xs font-bold text-slate-700 dark:text-slate-300";
  const chip = (active: boolean) =>
    `rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
      active
        ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:border-sky-400 dark:text-sky-300"
        : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
    }`;
  const iconButton =
    "p-1.5 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200";

  return (
    <>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpen}
        title="Préparer une question pour une IA"
        className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>Agent IA</span>
      </button>

      {showFloating && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleOpen}
          title="Préparer une question pour une IA"
          className="no-print fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-blue-600 text-white px-4 py-2.5 text-xs font-bold shadow-lg hover:bg-slate-800 dark:hover:bg-blue-500 transition-all cursor-pointer border border-slate-700 dark:border-blue-400"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Agent IA</span>
        </button>
      )}

      {!isOpen && <SelectionButton onAsk={open} />}

      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label="Agent IA"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4 outline-none!"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                  Agent IA
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {chapterNumber}. {chapterTitle}
                </p>
              </div>
              <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setShowHelp((v) => !v)}
                  aria-expanded={showHelp}
                  aria-label="Comment ça marche ?"
                  title="Comment ça marche ?"
                  className={`${iconButton} ${showHelp ? "bg-blue-50 text-blue-700 dark:bg-sky-950/60 dark:text-sky-300" : ""}`}
                >
                  <CircleHelp className="w-5 h-5" />
                </button>
                <button type="button" onClick={() => setIsOpen(false)} aria-label="Fermer" className={iconButton}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {showHelp && (
              <div className="rounded-xl bg-blue-50 dark:bg-sky-950/40 p-3.5 text-sm text-slate-800 dark:text-slate-200 space-y-2">
                <ol className="list-decimal pl-5 space-y-1">
                  <li>
                    <strong>Surligne</strong> un passage de la page, puis clique sur « Demander à l&apos;IA ».
                  </li>
                  <li>
                    <strong>Choisis</strong> l&apos;aide que tu veux. Le site écrit le message pour toi.
                  </li>
                  <li>
                    <strong>Clique sur ton IA</strong> : le message est copié. Colle-le (Ctrl+V) et envoie.
                  </li>
                </ol>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Tu peux aussi l&apos;ouvrir sans rien surligner. L&apos;IA peut se tromper : vérifie avec le cours.
                </p>
              </div>
            )}

            {passage ? (
              <div className="rounded-xl border-l-4 border-blue-600 dark:border-sky-400 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-sky-300">
                    <Quote className="w-3.5 h-3.5" /> Passage surligné
                  </span>
                  <button type="button" onClick={() => setPassage(null)} className="text-slate-500 dark:text-slate-400 hover:text-red-600 cursor-pointer">
                    Retirer
                  </button>
                </div>
                <div className="math-flow max-h-32 overflow-y-auto text-sm text-slate-800 dark:text-slate-200">
                  <MathText text={passage.text} />
                </div>
                {passage.cut && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Passage trop long : seul le début est gardé.
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                Pour une aide plus précise, surligne d&apos;abord un passage de la page.
              </p>
            )}

            <div className="space-y-1.5">
              <span className={label}>Que veux-tu ?</span>
              <div className="flex flex-wrap gap-1.5">
                {HELP_MODES.map((mode) => (
                  <button key={mode.id} type="button" aria-pressed={helpMode === mode.id} onClick={() => setHelpMode(mode.id)} className={chip(helpMode === mode.id)}>
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ai-note" className={label}>
                Ta question (facultatif)
              </label>
              <textarea
                id="ai-note"
                rows={2}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                aria-expanded={showSettings}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" /> {showSettings ? "Cacher les réglages" : "Réglages"}
              </button>
              {showSettings && (
                <div className="mt-3 space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="ai-section" className={label}>
                      Partie du chapitre
                    </label>
                    <select
                      id="ai-section"
                      value={selectedSection}
                      onChange={(e) => setSelectedSection(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {[WHOLE, ...sections].map((section) => (
                        <option key={section} value={section}>
                          {toPlainText(section)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <span className={label}>Niveau de la réponse</span>
                    <div className="flex flex-wrap gap-1.5">
                      {DEPTH_LEVELS.map((item) => (
                        <button key={item.id} type="button" aria-pressed={depth === item.id} onClick={() => setDepth(item.id)} className={chip(depth === item.id)}>
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className={label}>Ajouter au message</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        aria-pressed={includeExcerpt}
                        onClick={() => setIncludeExcerpt((v) => !v)}
                        disabled={!courseText}
                        className={`${chip(includeExcerpt)} inline-flex items-center gap-1.5 disabled:opacity-40`}
                      >
                        <BookOpen className="w-3 h-3" /> Extrait du cours
                      </button>
                      {mistakes.length > 0 && (
                        <button
                          type="button"
                          aria-pressed={includeMistakes}
                          onClick={() => setIncludeMistakes((v) => !v)}
                          className={`${chip(includeMistakes)} inline-flex items-center gap-1.5`}
                        >
                          <AlertTriangle className="w-3 h-3" /> Mes erreurs ({Math.min(4, mistakes.length)})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <AiLinks prompt={generatedPrompt} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
