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
  FileText,
  Presentation,
  Wrench,
} from "lucide-react";
import { normalizeText } from "@/lib/text";
import type { SearchEntry } from "@/types/pedagogy";

/** Ouvre la recherche depuis un autre endroit de la page (barre du haut sur téléphone, page introuvable). */
export const OPEN_SEARCH = "ats-open-search";

type SearchTypeFilter = "all" | SearchEntry["type"];

/** Les mêmes mots que les onglets d'un chapitre. */
const TYPE_LABELS: Record<SearchTypeFilter, string> = {
  all: "Tout",
  Cours: "Cours",
  Fiche: "Fiche",
  Exercices: "Exos",
  DS: "DS",
  Khôlle: "Khôlles",
  Flashcard: "Cartes",
  QCM: "QCM",
  Page: "Page",
};

const TYPE_ICONS: Record<SearchEntry["type"], typeof BookOpen> = {
  Cours: BookOpen,
  Fiche: FileText,
  Exercices: ClipboardList,
  DS: ClipboardList,
  Khôlle: Presentation,
  Flashcard: Layers,
  QCM: CheckSquare,
  Page: Wrench,
};
/** À pertinence égale, le cours passe avant la fiche, les exercices, les cartes et les QCM. */
const TYPE_ORDER: SearchEntry["type"][] = ["Page", "Cours", "Fiche", "Exercices", "DS", "Khôlle", "Flashcard", "QCM"];

interface IndexedEntry extends SearchEntry {
  normTitle: string;
  normText: string;
  normChapter: string;
}

/** Les quelques mots autour du premier mot trouvé. */
function excerpt(entry: IndexedEntry, words: string[]): string {
  if (!entry.text) return "";
  // normText a la même longueur que le texte dans presque tous les cas (œ compte double).
  const at = Math.min(...words.map((word) => entry.normText.indexOf(word)).filter((i) => i >= 0), Infinity);
  const start = at === Infinity || at < 60 ? 0 : entry.text.indexOf(" ", at - 50) + 1;
  return `${start > 0 ? "… " : ""}${entry.text.slice(start, start + 160)}${entry.text.length > start + 160 ? " …" : ""}`;
}

export default function SearchModal({ compact = false }: { compact?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<SearchTypeFilter>("all");
  const [indexData, setIndexData] = useState<IndexedEntry[]>([]);
  const [failed, setFailed] = useState(false);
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
    const open = () => setIsOpen(true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener(OPEN_SEARCH, open);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(OPEN_SEARCH, open);
    };
  }, []);

  // Chargement de l'index à la première ouverture ; la recherche précédente est effacée.
  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setTypeFilter("all");
    if (indexData.length > 0) return;
    setIsLoading(true);
    setFailed(false);
    fetch("/api/recherche")
      .then((response) => response.json())
      .then((entries: SearchEntry[]) =>
        setIndexData(
          entries.map((entry) => ({
            ...entry,
            normTitle: normalizeText(entry.title),
            normText: normalizeText(entry.text),
            normChapter: normalizeText(`${entry.subjectTitle} ${entry.chapterTitle}`),
          }))
        )
      )
      .catch(() => setFailed(true))
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const words = useMemo(
    () => normalizeText(query).split(/[^a-z0-9]+/).filter((word) => word.length > 1 || /\d/.test(word)),
    [query]
  );

  const results = useMemo(() => {
    const pool = typeFilter === "all" ? indexData : indexData.filter((item) => item.type === typeFilter);
    if (words.length === 0) return pool.filter((item) => item.type === "Page" || !item.href.includes("#")).slice(0, 10);
    return pool
      .map((item) => {
        let score = 0;
        for (const word of words) {
          if (item.normTitle.includes(word)) score += 6;
          else if (item.normText.includes(word)) score += 2;
          else if (item.normChapter.includes(word)) score += 1;
          else return { item, score: 0 };
        }
        return { item, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || TYPE_ORDER.indexOf(a.item.type) - TYPE_ORDER.indexOf(b.item.type))
      .slice(0, 30)
      .map(({ item }) => item);
  }, [words, typeFilter, indexData]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, typeFilter, isOpen]);

  const handleNavigate = (href: string) => {
    setIsOpen(false);
    // Sur la même page, un rechargement ouvre la bonne carte ou la bonne question.
    if (href.includes("?") && href.split("?")[0] === window.location.pathname) window.location.assign(href);
    else router.push(href);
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
          <Search className="w-4 h-4 text-blue-600 dark:text-sky-400" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors cursor-pointer border border-slate-200/80 dark:border-slate-700"
        >
          <span className="flex items-center gap-2">
            <Search className="w-4 h-4 text-blue-600 dark:text-sky-400" />
            <span>Rechercher</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[0.625rem] font-mono font-semibold bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 rounded border border-slate-200 dark:border-slate-700">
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
            role="dialog"
            aria-label="Recherche"
          >
            <div
              className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Champ de saisie */}
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <Search className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Ex. : Bernoulli, dérivée, hacheur"
                  aria-label="Rechercher"
                  className="no-ring w-full text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Fermer la recherche"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filtres rapides par type */}
              <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 overflow-x-auto">
                {(["all", "Cours", "Fiche", "Exercices", "DS", "Khôlle", "Flashcard", "QCM"] as SearchTypeFilter[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        typeFilter === t
                          ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                      }`}
                    >
                      {TYPE_LABELS[t]}
                    </button>
                  )
                )}
                <span className="ml-auto text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                  ↑ ↓ naviguer • Entrée ouvrir
                </span>
              </div>

              {/* Liste des résultats */}
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-2">
                {isLoading ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Chargement…
                  </div>
                ) : failed ? (
                  <div className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">
                    La recherche ne répond pas. Vérifie ta connexion, puis rouvre cette fenêtre.
                  </div>
                ) : results.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Aucun résultat trouvé pour « <strong>{query}</strong> ».
                  </div>
                ) : (
                  results.map((item, idx) => {
                    const isSelected = idx === selectedIndex;
                    const TypeIcon = TYPE_ICONS[item.type];
                    const snippet = excerpt(item, words);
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
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              <TypeIcon className="w-3 h-3" />
                              {TYPE_LABELS[item.type]}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {[item.subjectTitle, item.chapterTitle].filter(Boolean).join(" · ")}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                            <MathText text={item.title} />
                          </p>
                          {snippet && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{snippet}</p>
                          )}
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 mt-2 transition-colors ${
                            isSelected
                              ? "text-blue-600 dark:text-sky-400"
                              : "text-slate-400 group-hover:text-blue-600"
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
