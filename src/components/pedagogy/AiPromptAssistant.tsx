"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Sparkles,
  X,
  Copy,
  Check,
  Wand2,
  BookOpen,
  HelpCircle,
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
    role: "Professeur Agrégé de Physique-Chimie en classe préparatoire ATS",
    guidelines:
      "Respecte strictement les conventions françaises (convention récepteur/générateur, unités SI, homogénéité des formules, bilans explicites, schémas conceptuels si utile, ordres de grandeur).",
  },
  mathematiques: {
    role: "Professeur Agrégé de Mathématiques en classe préparatoire ATS",
    guidelines:
      "Précise systématiquement les hypothèses des théorèmes utilisés, détaille chaque étape de calcul sans sauter d'intermédiaire, donne l'interprétation géométrique ou intuitive puis un contre-exemple si pertinent.",
  },
  sii: {
    role: "Professeur Agrégé de Sciences Industrielles de l'Ingénieur (SII) en prépa ATS",
    guidelines:
      "Utilise les notations normalisées ATS (SLCI, transformée de Laplace p, torseurs avec point de réduction et base de projection, chaînes fonctionnelles, lecture de diagrammes de Bode/SysML).",
  },
  informatique: {
    role: "Professeur d'Informatique en classe préparatoire ATS",
    guidelines:
      "Utilise exclusivement du Python impératif conforme au programme ATS (sans bibliothèques exotiques sauf numpy/matplotlib si numérique), précise les préconditions, les invariants de boucle, les cas limites et la complexité.",
  },
  "francais-philosophie": {
    role: "Professeur de Lettres et Philosophie en classe préparatoire ATS",
    guidelines:
      "Appuie-toi sur la méthodologie officielle du concours ATS (contraction de texte fidèle sans paraphrase, problématisation rigoureuse en dissertation) avec des définitions conceptuelles précises et des références littéraires ou philosophiques exactes.",
  },
  anglais: {
    role: "Professeur d'Anglais scientifique et technique en classe préparatoire ATS",
    guidelines:
      "Explique les nuances grammaticales ou lexicales avec des exemples en contexte scientifique/industriel, signale les faux-amis fréquents et propose des tournures idiomatiques valorisées au concours.",
  },
};

const HELP_MODES: Array<{
  id: HelpMode;
  label: string;
  shortDesc: string;
  instruction: string;
}> = [
  {
    id: "explain",
    label: "Expliquer simplement",
    shortDesc: "Intuition + analogie concrète",
    instruction:
      "Explique-moi cette notion avec clarté en commençant par l'intuition physique/mathématique ou une analogie concrète, puis relie-la au formalisme du cours.",
  },
  {
    id: "derivation",
    label: "Détailler un calcul / démo",
    shortDesc: "Étape par étape sans sauter",
    instruction:
      "Détaille la démonstration ou la méthode de calcul étape par étape, en justifiant chaque passage (hypothèses, changements de variables, approximations).",
  },
  {
    id: "example",
    label: "Exemple type Concours ATS",
    shortDesc: "Application corrigée",
    instruction:
      "Propose un exercice d'application court et réaliste de niveau Concours ATS sur ce point précis, suivi de sa correction rédigée comme attendue le jour du concours.",
  },
  {
    id: "traps",
    label: "Pièges de khôlle / écrit",
    shortDesc: "Erreurs classiques à éviter",
    instruction:
      "Liste les erreurs les plus fréquentes des étudiants de prépa ATS sur cette notion (signes, hypothèses oubliées, unités, cas limites) et explique comment les vérifier rapidement.",
  },
  {
    id: "quiz",
    label: "Vérifier ma compréhension",
    shortDesc: "3 questions progressives",
    instruction:
      "Pose-moi 3 questions courtes et progressives sur cette notion (sans me donner les réponses tout de suite) pour tester si j'ai vraiment compris, et attends mes réponses pour me corriger.",
  },
];

const DEPTH_LEVELS: Array<{
  id: DepthLevel;
  label: string;
  instruction: string;
}> = [
  {
    id: "beginner",
    label: "Repartir de zéro",
    instruction:
      "Adapte le niveau comme si je partais de zéro : vocabulaire accessible, phrases courtes, aucune étape implicite.",
  },
  {
    id: "ats",
    label: "Niveau Prépa ATS",
    instruction:
      "Garde un niveau rigoureux et efficace adapté à la préparation du Concours ATS (BTS/DUT vers écoles d'ingénieurs).",
  },
  {
    id: "advanced",
    label: "Approfondi (Oral / Khôlle)",
    instruction:
      "Approfondis les subtilités théoriques et les questions de cours exigeantes susceptibles de tomber à l'oral de khôlle ou aux épreuves écrites.",
  },
];

const TAB_LABELS: Record<ChapterTabId, string> = {
  cours: "Cours détaillé",
  synthese: "Fiche Synthèse",
  flashcards: "Flashcards",
  qcm: "QCM & Annales",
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

  // Capture la sélection de texte éventuelle avant ouverture + extrait les sections H2 du cours actif
  const handleOpen = () => {
    if (typeof window !== "undefined") {
      const sel = window.getSelection()?.toString().trim();
      if (sel && sel.length >= 4 && sel.length <= 1200) {
        setUserNote(sel);
      }

      // Extraire les titres H2/H3 visibles dans l'article actif pour proposer les thèmes exacts du chapitre
      const headings = Array.from(
        document.querySelectorAll("article h2, article h3")
      )
        .filter((el) => {
          const parentHidden = el.closest(".hidden");
          return !parentHidden;
        })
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
        role: "Professeur en classe préparatoire ATS",
        guidelines:
          "Sois clair, structuré, rigoureux et adapté aux attentes du concours ATS.",
      };
    const modeObj =
      HELP_MODES.find((m) => m.id === helpMode) ?? HELP_MODES[0];
    const depthObj =
      DEPTH_LEVELS.find((d) => d.id === depth) ?? DEPTH_LEVELS[1];

    const lines: string[] = [
      `Tu es un ${profile.role}.`,
      "",
      "### Contexte de révision",
      `- Matière : ${subjectTitle}`,
      `- Chapitre ${chapterNumber} : ${chapterTitle}`,
      `- Support consulté : ${TAB_LABELS[activeTab]}`,
      `- Thème / Partie ciblée : ${selectedSection}`,
      "",
      "### Ce que je ne comprends pas / Ma demande",
      userNote.trim()
        ? userNote.trim()
        : `Je bloque sur la partie « ${selectedSection} » de ce chapitre et j'aimerais la maîtriser solidement.`,
      "",
      "### Ce que j'attends de ta réponse",
      `1. Objectif : ${modeObj.instruction}`,
      `2. Niveau : ${depthObj.instruction}`,
      `3. Rigueur disciplinaire : ${profile.guidelines}`,
    ];

    if (helpMode !== "quiz") {
      lines.push(
        "4. Vérification finale : Termine par 1 question rapide (avec réponse cachée ou à la fin) pour que je vérifie immédiatement ma compréhension."
      );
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
      // Fallback silencieux si clipboard bloqué
    }
  };

  return (
    <>
      {/* Bouton flottant discret accessible partout dans le chapitre */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpen}
        className="no-print fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-slate-900 dark:bg-blue-600 text-white px-4 py-3 text-xs sm:text-sm font-bold shadow-lg hover:bg-slate-800 dark:hover:bg-blue-500 transition-all cursor-pointer border border-slate-700 dark:border-blue-400"
        title="Générer un prompt précis pour demander une explication à ton IA"
      >
        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
        <span>Créer un prompt IA</span>
      </button>

      {/* Modale Assistant Prompt IA */}
      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                  <Wand2 className="w-4 h-4" />
                  <span>Générateur de Prompt Spécialisé ATS</span>
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {chapterNumber}. {chapterTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sélectionne le thème qui bloque, précise ta question et copie le prompt prêt à coller dans ton IA (ChatGPT, Claude, Gemini…).
                </p>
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

            {/* 1. Thème / Section du chapitre */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span>1. Partie du cours concernée</span>
              </label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Tout le chapitre">
                  Tout le chapitre ({chapterTitle})
                </option>
                {sections.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Type d'explication souhaitée */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span>2. Ce dont tu as besoin</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {HELP_MODES.map((mode) => {
                  const active = helpMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setHelpMode(mode.id)}
                      className={`text-left rounded-xl border px-3 py-2 transition-colors cursor-pointer ${
                        active
                          ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 dark:border-sky-400"
                          : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      <div
                        className={`text-xs font-bold ${
                          active
                            ? "text-blue-700 dark:text-sky-300"
                            : "text-slate-800 dark:text-slate-200"
                        }`}
                      >
                        {mode.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {mode.shortDesc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Niveau de détail */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                3. Niveau d&apos;explication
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

            {/* 4. Passage ou question précise */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  4. Passage du cours ou question précise (optionnel)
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
                rows={3}
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="Ex : Je ne comprends pas pourquoi on utilise le théorème de la valeur finale ici, ou colle directement un passage du cours..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-400">
                Astuce : surligne un texte dans le cours avant de cliquer sur « Créer un prompt IA » pour le pré-remplir automatiquement.
              </p>
            </div>

            {/* Aperçu et bouton Copier */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Prompt généré (prêt à copier)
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
                      <span>Prompt copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copier le prompt</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs font-mono text-slate-800 dark:text-slate-200 max-h-52 overflow-y-auto leading-relaxed">
                {generatedPrompt}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
