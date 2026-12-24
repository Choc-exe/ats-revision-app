"use client";

import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import MathText from "@/components/mdx/MathText";
import {
  Search,
  X,
  BookOpen,
  Layers,
  CheckSquare,
  ArrowRight,
  ClipboardList,
} from "lucide-react";

type SearchTypeFilter = "all" | "Chapitre" | "DS" | "Flashcard" | "QCM";

export default function SearchModal({ compact = false }: { compact?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<SearchTypeFilter>("all");
  const [indexData, setIndexData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Raccourci clavier Ctrl+K / Cmd+K et touche Échap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Chargement de l'index à la première ouverture
  useEffect(() => {
    if (isOpen && indexData.length === 0 && !isLoading) {
      setIsLoading(true);
      fetch("/api/study-data")
        .then((res) => res.json())
        .then((data) => {
          if (data.searchIndex) setIndexData(data.searchIndex);
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, indexData.length, isLoading]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool =
      typeFilter === "all"
        ? indexData
        : indexData.filter((item) => item.type === typeFilter);
    if (!q) return pool.slice(0, 10);
    return pool
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.snippet.toLowerCase().includes(q) ||
          item.chapterTitle.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [query, typeFilter, indexData]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, typeFilter, isOpen]);

  const handleNavigate = (href: string) => {
    setIsOpen(false);
    setQuery("");
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[selectedIndex];
      if (target) handleNavigate(target.href);
    }
  };

  return (
    <>
      {/* Bouton déclencheur dans la Sidebar */}
      {compact ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="Rechercher (Ctrl+K)"
          className="w-full flex items-center justify-center p-2.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 text-red-600 dark:text-red-400" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors cursor-pointer border border-slate-200/80 dark:border-slate-700"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
            <span>Rechercher un concept...</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 rounded border border-slate-200 dark:border-slate-700">
            Ctrl K
          </kbd>
        </button>
      )}

      {/* Fenêtre modale de recherche montée dans document.body pour éviter le clipping de la Sidebar */}
      {isOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-20 px-4"
            onClick={() => setIsOpen(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Champ de saisie */}
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <Search className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Ex : Bernoulli, Laplace, Gauss, Hacheur, Dichotomie, DS..."
                  className="w-full text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filtres rapides par type */}
              <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-x-auto">
                {(["all", "Chapitre", "DS", "Flashcard", "QCM"] as SearchTypeFilter[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        typeFilter === t
                          ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                      }`}
                    >
                      {t === "all" ? "Tout" : t}
                    </button>
                  )
                )}
                <span className="ml-auto text-[10px] text-slate-400 hidden sm:inline">
                  ↑ ↓ naviguer • Entrée ouvrir
                </span>
              </div>

              {/* Liste des résultats */}
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2">
                {isLoading ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Chargement de l&apos;index pédagogique...
                  </div>
                ) : results.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Aucun résultat trouvé pour « <strong>{query}</strong> ».
                  </div>
                ) : (
                  results.map((item, idx) => {
                    const isSelected = idx === selectedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => handleNavigate(item.href)}
                        className={`w-full flex items-start justify-between gap-3 p-3 rounded-xl text-left transition-colors group cursor-pointer ${
                          isSelected
                            ? "bg-blue-50/90 dark:bg-sky-950/50"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-300">
                              {item.type === "Chapitre" && <BookOpen className="w-3 h-3" />}
                              {item.type === "DS" && <ClipboardList className="w-3 h-3" />}
                              {item.type === "Flashcard" && <Layers className="w-3 h-3" />}
                              {item.type === "QCM" && <CheckSquare className="w-3 h-3" />}
                              {item.type}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400 truncate">
                              {item.subjectTitle} • {item.chapterTitle}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            <MathText text={item.title} />
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            <MathText text={item.snippet} />
                          </p>
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 mt-2 transition-colors ${
                            isSelected
                              ? "text-blue-600 dark:text-sky-400"
                              : "text-slate-400 group-hover:text-red-600"
                          }`}
                        />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
