"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUp,
  BookOpen,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  Layers,
  PenLine,
} from "lucide-react";
import { getSubjectById } from "@/lib/curriculum";
import AiPromptAssistant from "@/components/pedagogy/AiPromptAssistant";
import { SOURCE_ATTRIBUTE } from "@/lib/selection";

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
  }, [pathname]);

  const { previous, next } = useMemo(() => {
    const chapters = getSubjectById(subjectId)?.chapters ?? [];
    const index = chapters.findIndex((chapter) => chapter.id === chapterId);
    return { previous: chapters[index - 1], next: chapters[index + 1] };
  }, [subjectId, chapterId]);
  const neighbourTab = activeTab === "exercices" || activeTab === "ds" ? "cours" : activeTab;

  return (
    <div className="pb-16">
      <div className="no-print fixed top-0 inset-x-0 lg:left-[var(--sidebar-width,288px)] h-0.5 z-50 pointer-events-none">
        <div className="h-full bg-blue-600 dark:bg-sky-400" style={{ width: `${progress}%` }} />
      </div>

      <header className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 pt-5 mb-5">
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400 min-w-0">
              <span className="uppercase tracking-wider text-red-600 dark:text-red-400 font-bold">{subjectTitle}</span>
              <span>Chapitre {chapterNumber}</span>
            </div>
            <AiPromptAssistant
              subjectId={subjectId}
              subjectTitle={subjectTitle}
              chapterId={chapterId}
              chapterNumber={chapterNumber}
              chapterTitle={chapterTitle}
              activeTab={activeTab}
              showFloating={showFloatingAgent}
            />
          </div>

          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            <span className="font-mono text-red-600 dark:text-red-400 mr-2">{chapterNumber}.</span>
            {chapterTitle}
          </h1>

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
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-4 py-2 sm:py-3 text-[11px] sm:text-sm font-bold border-b-2 transition-colors ${
                    isActive
                      ? "border-red-600 text-red-600 dark:border-red-400 dark:text-red-400 bg-red-50/40 dark:bg-red-950/20"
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

      <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
        <div {...{ [SOURCE_ATTRIBUTE]: "" }}>{children}</div>

        {(previous || next) && (
          <div className="no-print mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-2 gap-3">
            {previous ? (
              <Link
                href={`/${subjectId}/${previous.id}/${neighbourTab}`}
                className="min-w-0 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="min-w-0">
                  <span className="text-[11px] font-semibold text-slate-500 block">Chapitre précédent</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                    {previous.number}. {previous.title}
                  </span>
                </span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next && (
              <Link
                href={`/${subjectId}/${next.id}/${neighbourTab}`}
                className="min-w-0 flex items-center justify-end gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 transition-colors text-right"
              >
                <span className="min-w-0">
                  <span className="text-[11px] font-semibold text-slate-500 block">Chapitre suivant</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                    {next.number}. {next.title}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            )}
          </div>
        )}
      </div>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Remonter en haut de la page"
          className="no-print fixed bottom-4 right-32 z-30 p-2.5 rounded-full bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
