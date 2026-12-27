"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Minus, X } from "lucide-react";
import { ATS_CURRICULUM, isInProgram, SUBJECT_COLUMNS } from "@/lib/curriculum";
import { chapterKey } from "@/lib/srs-storage";
import { subjectStyle } from "@/lib/subject-style";

interface TickProps {
  id: string;
  checked: boolean;
  /** Une partie seulement de la matière est cochée. */
  partial?: boolean;
  label: string;
  onChange: () => void;
}

/** Vraie case à cocher, dessinée comme sur la page d'anglais. */
function Tick({ id, checked, partial = false, label, onChange }: TickProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current) input.current.indeterminate = partial;
  }, [partial]);
  const Icon = partial ? Minus : Check;
  return (
    <span className="relative w-5 h-5 shrink-0">
      <input
        ref={input}
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className="peer absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
      <span
        aria-hidden
        className={`w-5 h-5 rounded-md border flex items-center justify-center pointer-events-none peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-blue-600 dark:peer-focus-visible:ring-sky-400 dark:peer-focus-visible:ring-offset-slate-900 ${
          checked || partial ? "bg-blue-600 border-blue-600 text-white" : "border-slate-400 dark:border-slate-500"
        }`}
      >
        {(checked || partial) && <Icon className="w-3.5 h-3.5" strokeWidth={3.5} />}
      </span>
    </span>
  );
}

interface ChapterPickerProps {
  /** Chapitres cochés, « matière/chapitre ». */
  chosen: string[];
  onChange: (chapters: string[]) => void;
  onClose: () => void;
  session: number;
  /** Niveau des chapitres déjà commencés, en pour cent. */
  levels: Map<string, number>;
}

/** Fenêtre de choix des chapitres. Tout tient sur deux colonnes ; sur téléphone, chaque matière se déplie. */
export default function ChapterPicker({ chosen, onChange, onClose, session, levels }: ChapterPickerProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = new Set(chosen);
  const [open, setOpen] = useState(() => new Set(chosen.map((key) => key.split("/")[0])));

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const toggle = (keys: string[], on: boolean) => {
    const next = new Set(selected);
    for (const key of keys) {
      if (on) next.add(key);
      else next.delete(key);
    }
    onChange([...next]);
  };
  const unfold = (subjectId: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(subjectId)) next.add(subjectId);
      return next;
    });
  const close = () => dialog.current?.close();
  const line = "border-slate-200 dark:border-slate-800";

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-titre`}
      onClose={onClose}
      onClick={(event) => {
        // Un clic à côté de la fenêtre la ferme : les cases cochées sont gardées.
        if (event.target === event.currentTarget) close();
      }}
      className={`m-auto w-[calc(100vw-1.5rem)] max-w-5xl max-h-[calc(100dvh-1.5rem)] open:flex flex-col overflow-hidden rounded-2xl border ${line} bg-white dark:bg-slate-900 p-0 text-left text-slate-900 dark:text-white shadow-2xl backdrop:bg-slate-950/60`}
    >
      <header className={`shrink-0 flex items-start justify-between gap-4 border-b ${line} px-4 sm:px-6 py-4`}>
        <div>
          <h2 id={`${id}-titre`} className="text-lg font-extrabold leading-snug">
            Choisis tes chapitres
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            La séance ne portera que sur eux. Coche une matière pour la prendre en entier.
          </p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Fermer"
          className="shrink-0 -m-1.5 p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 md:py-4 flex flex-col md:grid md:grid-cols-2 md:gap-x-10">
        {SUBJECT_COLUMNS.map((column) => (
          <div key={column[0].id} className="contents md:block md:space-y-4">
            {column.map((subject) => {
              const chapters = subject.chapters.filter((chapter) => isInProgram(subject.id, chapter.id, session));
              const keys = chapters.map((chapter) => chapterKey(subject.id, chapter.id));
              const count = keys.filter((key) => selected.has(key)).length;
              const full = count === keys.length;
              const isOpen = open.has(subject.id);
              const name = <span className={`text-base font-extrabold ${subjectStyle(subject.id).text}`}>{subject.shortTitle}</span>;
              const total = (
                <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                  {count} sur {keys.length}
                </span>
              );
              return (
                <section
                  key={subject.id}
                  aria-label={subject.shortTitle}
                  // Sur téléphone, les matières reprennent l'ordre du menu.
                  style={{ order: ATS_CURRICULUM.indexOf(subject) }}
                  className={`shrink-0 border-b md:border-b-0 ${line} py-3 md:py-0`}
                >
                  <div className="flex items-center gap-3">
                    <Tick
                      id={`${id}-${subject.id}`}
                      checked={full}
                      partial={count > 0 && !full}
                      label={`${subject.shortTitle}, toute la matière`}
                      onChange={() => toggle(keys, !full)}
                    />
                    <label htmlFor={`${id}-${subject.id}`} className="hidden md:flex flex-1 items-baseline justify-between gap-3 cursor-pointer">
                      {name}
                      {total}
                    </label>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => unfold(subject.id)}
                      className="md:hidden flex-1 flex items-center justify-between gap-3 py-1 text-left cursor-pointer"
                    >
                      {name}
                      <span className="shrink-0 flex items-center gap-2">
                        {total}
                        <ChevronDown className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </span>
                    </button>
                  </div>
                  <ul className={`mt-1 md:block ${isOpen ? "" : "hidden"}`}>
                    {chapters.map((chapter, index) => {
                      const key = keys[index];
                      const level = levels.get(key);
                      return (
                        <li key={key}>
                          <label className="-mx-2 px-2 py-2 md:py-1 flex items-center gap-3 rounded-lg text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Tick
                              id={`${id}-${key}`}
                              checked={selected.has(key)}
                              label={chapter.title}
                              onChange={() => toggle([key], !selected.has(key))}
                            />
                            <span className="min-w-0 flex-1 leading-snug text-slate-800 dark:text-slate-200">{chapter.title}</span>
                            {level !== undefined && (
                              <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">{level}&nbsp;%</span>
                            )}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        ))}
      </div>

      <footer className={`shrink-0 flex items-center justify-between gap-4 border-t ${line} px-4 sm:px-6 py-3 sm:py-4`}>
        <div className="flex flex-wrap items-baseline gap-x-4 text-sm">
          <p role="status" className="font-bold">
            {chosen.length === 0 ? "Aucun chapitre coché" : `${chosen.length} chapitre${chosen.length > 1 ? "s" : ""}`}
          </p>
          <button
            type="button"
            onClick={() => onChange([])}
            disabled={chosen.length === 0}
            className="font-semibold text-blue-700 dark:text-sky-300 enabled:hover:underline enabled:cursor-pointer disabled:opacity-40"
          >
            Tout désélectionner
          </button>
        </div>
        <button
          type="button"
          onClick={close}
          className="shrink-0 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
        >
          Valider
        </button>
      </footer>
    </dialog>
  );
}
