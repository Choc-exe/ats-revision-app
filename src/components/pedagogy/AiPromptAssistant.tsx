"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { chapterLevel, getChapterResults, getDsRecords, getMistakesBook, getSrsRecords, type MistakeRecord } from "@/lib/srs-storage";
import { TUTOR_MODES, tutorPrompt, type TutorMode } from "@/lib/tutor";
import AiLinks from "./AiLinks";

interface TutorProps {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
}

/** Matières qui ont une épreuve orale au concours. */
const ORAL = ["physique-chimie", "mathematiques", "sii", "anglais"];

/** Tuteur : prépare un message avec le cours, le niveau et les erreurs de l'élève, pour l'IA de son choix. */
export default function AiPromptAssistant({ subjectId, subjectTitle, chapterId, chapterNumber, chapterTitle }: TutorProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<TutorMode>("quiz");
  const [note, setNote] = useState("");
  const [course, setCourse] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [level, setLevel] = useState<number | null>(null);

  const start = () => {
    const selection = window.getSelection()?.toString().trim() ?? "";
    if (selection.length >= 4 && selection.length <= 1500) {
      setNote(selection);
      setMode("explain");
    }
    setMistakes(
      Object.values(getMistakesBook())
        .filter((m) => m.subjectId === subjectId && m.chapterId === chapterId)
        .sort((a, b) => b.lastFailedAt - a.lastFailedAt)
    );
    const cards = getSrsRecords();
    const own = Object.values(cards).filter((r) => r.subjectId === subjectId && r.chapterId === chapterId).length;
    const value = chapterLevel(subjectId, chapterId, Math.max(own, 15), cards, getChapterResults(), getDsRecords());
    setLevel(own > 0 || value > 0 ? value : null);
    setOpen(true);
    if (course === null) {
      fetch(`/api/tuteur/${subjectId}/${chapterId}`)
        .then((response) => response.json())
        .then((data: { course: string }) => setCourse(data.course))
        .catch(() => setCourse(""));
    }
  };

  useEffect(() => {
    setCourse(null);
    setNote("");
    setOpen(false);
  }, [subjectId, chapterId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open]);

  const modes = TUTOR_MODES.filter(
    (item) => (item.id !== "oral" || ORAL.includes(subjectId)) && (item.id !== "mistakes" || mistakes.length > 0)
  );
  const active = modes.some((item) => item.id === mode) ? mode : "quiz";
  const prompt = useMemo(
    () => tutorPrompt(active, note, { subjectId, subjectTitle, chapterTitle, level, mistakes, course: course ?? "" }),
    [active, note, subjectId, subjectTitle, chapterTitle, level, mistakes, course]
  );
  const placeholder = {
    quiz: "Facultatif : une partie précise à travailler",
    explain: "La notion ou la phrase du cours à expliquer",
    hint: "Colle l'énoncé et ce que tu as déjà essayé",
    grade: "Colle l'énoncé et ta réponse, ou joins une photo dans la conversation",
    oral: "Facultatif : un thème précis",
    mistakes: "Facultatif : ce que tu ne comprends pas",
  }[active];

  return (
    <>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={start}
        title="Prépare une conversation avec l'IA de ton choix, à partir de ce cours et de tes erreurs"
        className="no-print shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" /> Tuteur IA
      </button>

      {open && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tuteur IA"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Tuteur IA</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {chapterNumber}. {chapterTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type d'aide">
              {modes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active === item.id}
                  onClick={() => setMode(item.id)}
                  className={`min-w-0 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active === item.id
                      ? "border-blue-600 bg-blue-50 dark:bg-sky-950/50 dark:border-sky-400"
                      : "border-slate-200 dark:border-slate-700 hover:border-blue-400"
                  }`}
                >
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{item.label}</span>
                  <span className="block text-xs text-slate-600 dark:text-slate-400">
                    {item.id === "mistakes"
                      ? `${mistakes.length} erreur${mistakes.length > 1 ? "s" : ""} dans ce chapitre`
                      : item.hint}
                  </span>
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={placeholder}
              aria-label="Ta question"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
            />

            <AiLinks prompt={prompt} disabled={course === null} />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Le message contient le cours du chapitre{mistakes.length > 0 ? ", ton niveau et tes erreurs" : ""}. Une IA
              peut se tromper : en cas de doute, le cours a raison.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
