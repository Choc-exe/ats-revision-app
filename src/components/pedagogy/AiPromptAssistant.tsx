"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  X,
  Copy,
  Check,
  ExternalLink,
  BookOpen,
  AlertTriangle,
  Quote,
} from "lucide-react";
import {
  chapterLevel,
  getChapterResults,
  getDsRecords,
  getMistakesBook,
  getSrsRecords,
  type MistakeRecord,
} from "@/lib/srs-storage";
import type { ChapterTabId } from "@/components/layout/ChapterWorkspace";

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
    label: "Exemple ATS",
    instruction:
      "Propose un court exercice d'application réaliste de niveau Concours ATS sur ce point précis, suivi de sa correction rédigée.",
  },
  {
    id: "traps",
    label: "Pièges de khôlle",
    instruction:
      "Liste les erreurs classiques sur cette notion (signes, hypothèses, unités, cas limites) et comment les repérer vite.",
  },
  {
    id: "quiz",
    label: "Quiz / Khôlle",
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

const AI_PROVIDERS = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/new" },
  { name: "Gemini", href: "https://gemini.google.com/app" },
  { name: "Mistral", href: "https://chat.mistral.ai/chat" },
];

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "PRE",
  "TR",
  "SECTION",
  "ARTICLE",
]);

/**
 * Extrait proprement la sélection DOM de l'utilisateur en reconstituant les formules KaTeX
 * en LaTeX ($...$) au lieu de récupérer les dizaines de retours à la ligne MathML/spans.
 */
function extractCleanSelectionText(): string {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return "";
  }

  const rawText = selection.toString().trim();
  if (!rawText) return "";

  const container = document.createElement("div");
  for (let i = 0; i < selection.rangeCount; i++) {
    container.appendChild(selection.getRangeAt(i).cloneContents());
  }

  // Remplacer chaque rendu KaTeX par son source LaTeX propre
  container.querySelectorAll(".katex").forEach((katexEl) => {
    const ann = katexEl.querySelector('annotation[encoding="application/x-tex"]');
    const tex = ann?.textContent?.trim();
    if (tex) {
      const isDisplay = Boolean(katexEl.closest(".katex-display"));
      const replacement = document.createTextNode(
        isDisplay ? ` $$${tex}$$ ` : `$${tex}$`
      );
      katexEl.replaceWith(replacement);
    } else {
      // S'il n'y a pas d'annotation, supprimer le MathML doublon
      katexEl.querySelectorAll(".katex-mathml").forEach((el) => el.remove());
    }
  });

  // Au cas où la sélection ne commencerait qu'à l'intérieur d'un .katex-mathml / .katex-html
  container.querySelectorAll(".katex-mathml").forEach((el) => el.remove());

  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      // Collapse internal newlines from JSX/HTML formatting inside inline nodes
      const text = (node.textContent ?? "").replace(/\s*\r?\n\s*/g, " ");
      if (text) parts.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (el.tagName === "BR") {
      parts.push("\n");
      return;
    }
    const isBlock = BLOCK_TAGS.has(el.tagName);
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith("\n")) {
      parts.push("\n");
    }
    el.childNodes.forEach(walk);
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith("\n")) {
      parts.push("\n");
    }
  };

  walk(container);

  const cleaned = parts
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned) return cleaned;

  // Fallback sûr si aucun nœud DOM n'a été capturé
  return rawText.replace(/\s*\r?\n\s*/g, " ").replace(/[ \t]+/g, " ").trim();
}

/**
 * Extrait uniquement la section ciblée du texte du cours lorsqu'un thème précis est sélectionné.
 */
function extractSectionExcerpt(courseText: string, sectionTitle: string): string {
  if (!courseText) return "";
  if (!sectionTitle || sectionTitle === "Tout le chapitre") {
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
  const [selectedSection, setSelectedSection] = useState<string>("Tout le chapitre");
  const [helpMode, setHelpMode] = useState<HelpMode>("explain");
  const [depth, setDepth] = useState<DepthLevel>("ats");

  // Passage surligné dans le cours (séparé de la question libre pour un prompt 100% clair)
  const [selectedPassage, setSelectedPassage] = useState("");
  const [userNote, setUserNote] = useState("");

  const [courseText, setCourseText] = useState<string | null>(null);
  const [includeExcerpt, setIncludeExcerpt] = useState(false);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [includeMistakes, setIncludeMistakes] = useState(true);
  const [level, setLevel] = useState<number | null>(null);

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const previewRef = useRef<HTMLTextAreaElement>(null);

  const handleOpen = () => {
    if (typeof window !== "undefined") {
      const cleanSel = extractCleanSelectionText();
      if (cleanSel.length >= 3 && cleanSel.length <= 1600) {
        setSelectedPassage(cleanSel);
        setHelpMode("explain");
      }

      const headings = Array.from(
        document.querySelectorAll("article h2, article h3, main h2, main h3")
      )
        .filter((el) => !el.closest(".hidden") && !el.closest("[role='dialog']"))
        .map((el) => el.textContent?.trim() || "")
        .filter((t) => t.length > 0 && t.length < 110);

      const uniqueHeadings = Array.from(new Set(headings)).slice(0, 20);
      setSections(uniqueHeadings);
      if (
        uniqueHeadings.length > 0 &&
        selectedSection !== "Tout le chapitre" &&
        !uniqueHeadings.includes(selectedSection)
      ) {
        setSelectedSection("Tout le chapitre");
      }

      const chapterMistakes = Object.values(getMistakesBook())
        .filter((m) => m.subjectId === subjectId && m.chapterId === chapterId)
        .sort((a, b) => b.lastFailedAt - a.lastFailedAt);
      setMistakes(chapterMistakes);

      const cards = getSrsRecords();
      const own = Object.values(cards).filter(
        (r) => r.subjectId === subjectId && r.chapterId === chapterId
      ).length;
      const estimated = chapterLevel(
        subjectId,
        chapterId,
        Math.max(own, 15),
        cards,
        getChapterResults(),
        getDsRecords()
      );
      setLevel(own > 0 || estimated > 0 ? estimated : null);
    }

    setCopyState("idle");
    setIsOpen(true);

    if (courseText === null) {
      fetch(`/api/tuteur/${subjectId}/${chapterId}`)
        .then((res) => (res.ok ? res.json() : { course: "" }))
        .then((data: { course?: string }) => setCourseText(data.course ?? ""))
        .catch(() => setCourseText(""));
    }
  };

  useEffect(() => {
    setSelectedSection("Tout le chapitre");
    setCourseText(null);
    setSelectedPassage("");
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

    if (selectedPassage.trim()) {
      lines.push(
        "",
        "Passage du cours que je veux comprendre :",
        `« ${selectedPassage.trim()} »`
      );
    }

    if (userNote.trim()) {
      lines.push("", `Ma question : ${userNote.trim()}`);
    } else if (!selectedPassage.trim()) {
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
    selectedPassage,
    userNote,
    level,
    includeMistakes,
    mistakes,
    includeExcerpt,
    courseText,
  ]);

  const handleCopy = () => {
    navigator.clipboard
      .writeText(generatedPrompt)
      .then(() => {
        setCopyState("copied");
        setTimeout(() => setCopyState("idle"), 2400);
      })
      .catch(() => {
        setCopyState("failed");
        setTimeout(() => previewRef.current?.select(), 50);
      });
  };

  const placeholder = {
    explain: "Précise ce qui te bloque sur ce passage ou cette notion...",
    derivation: "Quelle formule ou étape de démonstration veux-tu détailler ?",
    hint: "Colle l'énoncé de l'exercice et ce que tu as déjà essayé...",
    example: "Facultatif : précise le sous-thème sur lequel tu veux t'entraîner",
    traps: "Facultatif : un point particulier qui te fait hésiter ?",
    quiz: "Facultatif : une partie précise à réviser",
  }[helpMode];

  return (
    <>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpen}
        title="Agent IA : créer un prompt précis adapté à ce thème"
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
          title="Agent IA : créer un prompt précis adapté à ce thème"
          className="no-print fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-slate-900 dark:bg-blue-600 text-white px-4 py-2.5 text-xs font-bold shadow-lg hover:bg-slate-800 dark:hover:bg-blue-500 transition-all cursor-pointer border border-slate-700 dark:border-blue-400"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Agent IA</span>
        </button>
      )}

      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Agent IA"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4"
          >
            {/* En-tête */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Agent IA
                  </h2>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {TAB_LABELS[activeTab]}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {chapterNumber}. {chapterTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Thème ciblé */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                Thème ciblé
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

            {/* 2. Besoin & 3. Niveau */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Besoin
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {HELP_MODES.map((mode) => {
                    const active = helpMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setHelpMode(mode.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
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

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  Niveau
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DEPTH_LEVELS.map((lvl) => {
                    const active = depth === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setDepth(lvl.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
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
            </div>

            {/* 4. Passage surligné (si capturé) + Question */}
            <div className="space-y-2">
              {selectedPassage && (
                <div className="rounded-xl border border-blue-200 dark:border-sky-800 bg-blue-50/60 dark:bg-sky-950/30 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 dark:text-sky-300">
                      <Quote className="w-3.5 h-3.5" />
                      <span>Passage sélectionné dans le cours</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPassage("")}
                      className="text-[11px] font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      Retirer
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={selectedPassage}
                    onChange={(e) => setSelectedPassage(e.target.value)}
                    aria-label="Passage sélectionné dans le cours"
                    className="w-full rounded-lg border border-blue-200/80 dark:border-sky-900 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Ta question (optionnel)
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
                placeholder={placeholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setIncludeExcerpt((v) => !v)}
                  disabled={courseText === ""}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                    includeExcerpt
                      ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-sky-950/50 dark:border-sky-400 dark:text-sky-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>
                    {includeExcerpt
                      ? "Extrait du cours inclus"
                      : "+ Joindre l'extrait du cours"}
                  </span>
                </button>

                {mistakes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIncludeMistakes((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      includeMistakes
                        ? "border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:border-amber-400 dark:text-amber-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    <span>
                      {includeMistakes
                        ? `${mistakes.length} erreur${mistakes.length > 1 ? "s" : ""} incluse${mistakes.length > 1 ? "s" : ""}`
                        : `+ Inclure mes ${mistakes.length} erreur${mistakes.length > 1 ? "s" : ""}`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 5. Prompt généré + Copier & Ouvrir */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Prompt prêt à copier
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    copyState === "copied"
                      ? "bg-emerald-600 text-white"
                      : "bg-blue-600 hover:bg-blue-500 text-white"
                  }`}
                >
                  {copyState === "copied" ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copier le prompt</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                ref={previewRef}
                readOnly
                value={generatedPrompt}
                rows={6}
                aria-label="Prompt généré"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-3 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Copier &amp; ouvrir :
                </span>
                {AI_PROVIDERS.map(({ name, href }) => (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-blue-500 hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
                  >
                    <span>{name}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>

              {copyState === "failed" && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                  Copie automatique bloquée : sélectionnez le texte ci-dessus et faites Ctrl+C.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
