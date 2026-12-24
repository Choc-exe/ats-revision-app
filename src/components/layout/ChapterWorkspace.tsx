"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  FileText,
  Layers,
  CheckSquare,
  ChevronRight,
  ChevronLeft,
  ClipboardList,
  ArrowUp,
} from "lucide-react";
import { getSubjectById } from "@/lib/curriculum";
import AiPromptAssistant from "@/components/pedagogy/AiPromptAssistant";

export type ChapterTabId = "cours" | "synthese" | "flashcards" | "qcm" | "ds";

interface ChapterWorkspaceProps {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
  courseNode: React.ReactNode;
  summaryNode: React.ReactNode;
  flashcardsNode: React.ReactNode;
  qcmNode: React.ReactNode;
  dsNode?: React.ReactNode;
}

const TABS: Array<{
  id: ChapterTabId;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    id: "cours",
    label: "Cours détaillé",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    id: "synthese",
    label: "Fiche Synthèse",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    id: "flashcards",
    label: "Flashcards",
    icon: <Layers className="w-4 h-4" />,
  },
  {
    id: "qcm",
    label: "QCM & Annales",
    icon: <CheckSquare className="w-4 h-4" />,
  },
  {
    id: "ds",
    label: "DS Concours",
    icon: <ClipboardList className="w-4 h-4" />,
  },
];

export default function ChapterWorkspace({
  subjectId,
  subjectTitle,
  chapterId,
  chapterNumber,
  chapterTitle,
  courseNode,
  summaryNode,
  flashcardsNode,
  qcmNode,
  dsNode,
}: ChapterWorkspaceProps) {
  const pathname = usePathname();
  const visibleTabs = dsNode ? TABS : TABS.filter((t) => t.id !== "ds");

  const detectTabFromPath = (path: string): ChapterTabId => {
    if (path.endsWith("/synthese")) return "synthese";
    if (path.endsWith("/flashcards")) return "flashcards";
    if (path.endsWith("/qcm")) return "qcm";
    if (path.endsWith("/ds") && dsNode) return "ds";
    return "cours";
  };

  const [activeTab, setActiveTab] = useState<ChapterTabId>(() =>
    detectTabFromPath(pathname)
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setActiveTab(detectTabFromPath(pathname));
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      setScrollProgress(progress);
      setShowScrollTop(scrollTop > 380);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeTab]);

  const { prevChapter, nextChapter } = useMemo(() => {
    const subject = getSubjectById(subjectId);
    if (!subject) return { prevChapter: null, nextChapter: null };
    const idx = subject.chapters.findIndex((c) => c.id === chapterId);
    return {
      prevChapter: idx > 0 ? subject.chapters[idx - 1] : null,
      nextChapter:
        idx >= 0 && idx < subject.chapters.length - 1
          ? subject.chapters[idx + 1]
          : null,
    };
  }, [subjectId, chapterId]);

  useEffect(() => {
    const onPopState = () => {
      setActiveTab(detectTabFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleSwitchTab = (tab: ChapterTabId) => {
    setActiveTab(tab);
    const newUrl = `/${subjectId}/${chapterId}/${tab}`;
    if (typeof window !== "undefined" && window.location.pathname !== newUrl) {
      window.history.pushState(null, "", newUrl);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Barre de progression de lecture ultra-fine */}
      <div className="no-print fixed top-0 inset-x-0 lg:left-[var(--sidebar-width,288px)] h-0.5 z-40 bg-transparent pointer-events-none">
        <div
          className="h-full bg-blue-600 dark:bg-sky-400 transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* En-tête d'origine du chapitre */}
      <header className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-5 -mx-4 sm:-mx-6 lg:-mx-8 mb-6">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Fil d'Ariane */}
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="uppercase tracking-wider text-red-600 dark:text-red-400 font-bold">
              {subjectTitle}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span>Chapitre {chapterNumber}</span>
          </div>

          {/* Titre du chapitre */}
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            <span className="font-mono text-red-600 dark:text-red-400 mr-2.5">
              {chapterNumber}.
            </span>
            {chapterTitle}
          </h1>

          {/* Barre d'onglets d'origine (commutation 0 ms) */}
          <nav className="flex items-center gap-1 pt-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800 -mb-5">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSwitchTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "border-red-600 text-red-600 dark:border-red-400 dark:text-red-400 bg-red-50/40 dark:bg-red-950/20"
                      : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Contenu des 4 vues gardées en mémoire avec le graphisme d'origine */}
      <div className="max-w-5xl mx-auto">
        <div className={activeTab === "cours" ? "block" : "hidden"}>
          {courseNode}
        </div>
        <div className={activeTab === "synthese" ? "block" : "hidden"}>
          {summaryNode}
        </div>
        <div className={activeTab === "flashcards" ? "block" : "hidden"}>
          {flashcardsNode}
        </div>
        <div className={activeTab === "qcm" ? "block" : "hidden"}>
          {qcmNode}
        </div>
        {dsNode && (
          <div className={activeTab === "ds" ? "block" : "hidden"}>
            {dsNode}
          </div>
        )}

        {/* Navigation Chapitre précédent / suivant */}
        {(prevChapter || nextChapter) && (
          <div className="no-print mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {prevChapter ? (
              <Link
                href={`/${subjectId}/${prevChapter.id}/${activeTab}`}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 transition-colors group"
              >
                <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Chapitre précédent
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                    {prevChapter.number}. {prevChapter.title}
                  </span>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {nextChapter && (
              <Link
                href={`/${subjectId}/${nextChapter.id}/${activeTab}`}
                className="flex items-center justify-end gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 transition-colors group text-right"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Chapitre suivant
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                    {nextChapter.number}. {nextChapter.title}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Bouton retour en haut discret */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Remonter en haut de la page"
          aria-label="Remonter en haut de la page"
          className="no-print fixed bottom-5 right-36 z-40 p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Assistant de génération de prompt IA spécialisé par matière et chapitre */}
      <AiPromptAssistant
        subjectId={subjectId}
        subjectTitle={subjectTitle}
        chapterNumber={chapterNumber}
        chapterTitle={chapterTitle}
        activeTab={activeTab}
      />
    </div>
  );
}