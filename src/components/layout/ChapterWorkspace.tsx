"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUp,
  BookOpen,
  CheckSquare,
  ClipboardList,
  FileText,
  Layers,
  PenLine,
} from "lucide-react";
import AiPromptAssistant from "@/components/pedagogy/AiPromptAssistant";
import { SOURCE_ATTRIBUTE } from "@/lib/selection";
import { subjectStyle } from "@/lib/subject-style";
import { saveLastPage } from "@/lib/last-page";

export type ChapterTabId = "cours" | "synthese" | "flashcards" | "qcm" | "exercices" | "ds";

interface ChapterWorkspaceProps {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
  hasExercises: boolean;
  hasDs: boolean;
  children: React.ReactNode;
}

const TABS: { id: ChapterTabId; label: string; Icon: typeof BookOpen }[] = [
  { id: "cours", label: "Cours", Icon: BookOpen },
  { id: "synthese", label: "Fiche", Icon: FileText },
  { id: "flashcards", label: "Cartes", Icon: Layers },
  { id: "qcm", label: "QCM", Icon: CheckSquare },
  { id: "exercices", label: "Exos", Icon: ClipboardList },
  { id: "ds", label: "DS", Icon: PenLine },
];

export default function ChapterWorkspace({
  subjectId,
  subjectTitle,
  chapterId,
  chapterNumber,
  chapterTitle,
  hasExercises,
  hasDs,
  children,
}: ChapterWorkspaceProps) {
  const pathname = usePathname();
  const activeTab = (pathname.split("/").pop() ?? "cours") as ChapterTabId;
  const visibleTabs = TABS.filter((tab) => (tab.id !== "exercices" || hasExercises) && (tab.id !== "ds" || hasDs));

  const [progress, setProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showFloatingAgent, setShowFloatingAgent] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(100, (window.scrollY / height) * 100) : 0);
      setShowFloatingAgent(window.scrollY > 240);
      setShowScrollTop(window.scrollY > 600);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // Un nouvel onglet s'ouvre toujours en haut de la page, sauf si le lien vise un passage précis.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
    // L'accueil propose de reprendre ici.
    saveLastPage({ subjectId, chapterId, tab: activeTab });
  }, [pathname, subjectId, chapterId, activeTab]);

  // Sur les cartes et le QCM, un bouton flottant cacherait les réponses : il se range dans l'en-tête.
  const docked = activeTab === "flashcards" || activeTab === "qcm";

  return (
    <div className="pb-16">
      <div className="no-print fixed top-0 inset-x-0 lg:left-[var(--sidebar-width,18rem)] h-0.5 z-50 pointer-events-none">
        <div className="h-full bg-blue-600 dark:bg-sky-400" style={{ width: `${progress}%` }} />
      </div>

      <header className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 pt-5 mb-5">
        <div className="chapter-width space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-sm font-bold ${subjectStyle(subjectId).text}`}>
                {subjectTitle}, chapitre {Number(chapterNumber)}
              </p>
              <h1 className="mt-0.5 text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {chapterTitle}
              </h1>
            </div>
            <AiPromptAssistant
              subjectId={subjectId}
              subjectTitle={subjectTitle}
              chapterId={chapterId}
              chapterNumber={chapterNumber}
              chapterTitle={chapterTitle}
              activeTab={activeTab}
              button={docked ? "docked" : showFloatingAgent ? "floating" : null}
            />
          </div>

          <nav
            aria-label="Parties du chapitre"
            className="grid gap-1 sm:flex"
            style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, minmax(0, 1fr))` }}
          >
            {visibleTabs.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <Link
                  key={id}
                  href={`/${subjectId}/${chapterId}/${id}`}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-4 sm:first:pl-1 py-2 sm:py-3 text-xs sm:text-sm font-bold border-b-[3px] transition-colors ${
                    isActive
                      ? "border-blue-600 text-blue-700 dark:border-sky-400 dark:text-sky-300"
                      : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Même largeur que l'en-tête : tous les onglets s'alignent sur le titre. */}
      <div className="px-3 sm:px-6">
        <div className="chapter-width" {...{ [SOURCE_ATTRIBUTE]: "" }}>
          {children}
        </div>
      </div>

      {showScrollTop && !docked && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Remonter en haut de la page"
          className="no-print fixed bottom-4 right-34 z-30 p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
