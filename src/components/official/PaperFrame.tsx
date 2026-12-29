"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, EyeOff } from "lucide-react";

/**
 * Vrai si le sujet peut s'afficher à côté de la grille : écran d'ordinateur, et navigateur qui sait lire un PDF dans une page.
 * Un téléphone ou une tablette n'en montre que la première page : le sujet s'ouvre alors à part.
 */
export function useCanEmbed(): boolean {
  const [able, setAble] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px) and (pointer: fine)");
    const update = () => setAble(query.matches && navigator.pdfViewerEnabled !== false);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return able;
}

interface PaperFrameProps {
  subject: string;
  year: number;
  pdf: string;
  /** Page à montrer : le lecteur se recharge quand elle change. */
  page?: number;
  onHide: () => void;
}

/** Le sujet, affiché depuis le site du concours : ce site n'en garde pas de copie. */
export default function PaperFrame({ subject, year, pdf, page = 1, onHide }: PaperFrameProps) {
  const action =
    "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer";
  return (
    <section
      aria-label={`Sujet officiel ${year}`}
      className="no-print flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
        <span className="min-w-0 truncate text-slate-600 dark:text-slate-400">Sujet officiel, affiché depuis concoursats.fr</span>
        <span className="flex shrink-0 gap-1">
          <a href={`${pdf}#page=${page}`} target="_blank" rel="noreferrer" className={action}>
            <ExternalLink className="h-3.5 w-3.5" /> Ouvrir à part
          </a>
          <button type="button" onClick={onHide} className={action}>
            <EyeOff className="h-3.5 w-3.5" /> Masquer
          </button>
        </span>
      </div>
      <iframe
        key={page}
        src={`${pdf}#page=${page}&navpanes=0&view=FitH`}
        title={`${subject}, sujet ${year}, PDF officiel`}
        referrerPolicy="no-referrer"
        className="min-h-0 w-full flex-1 bg-slate-200 dark:bg-slate-700"
      />
    </section>
  );
}
