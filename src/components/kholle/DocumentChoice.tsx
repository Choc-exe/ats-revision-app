"use client";

import React, { useMemo, useState } from "react";
import { FileText, ImageIcon } from "lucide-react";
import { PART_LABELS, type OralSummary } from "@/lib/kholles";
import Reel from "./Reel";

/** Oral d'anglais : deux documents tirés au sort, l'élève en prend un, comme au concours. */
export default function DocumentChoice({ documents, pool, onPick, onExit }: { documents: OralSummary[]; pool: OralSummary[]; onPick: (id: string) => void; onExit: () => void }) {
  const [rolled, setRolled] = useState(false);
  const titles = useMemo(
    () =>
      documents.map((document) => {
        const others = pool.filter((item) => item.id !== document.id).map((item) => item.title);
        const mixed = others.sort(() => Math.random() - 0.5).slice(0, 6);
        return [...mixed, ...mixed, document.title];
      }),
    // Les titres sont tirés une seule fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  return (
    <section className="space-y-5">
      <header>
        <button type="button" onClick={onExit} className="text-sm font-bold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
          ← Khôlles
        </button>
        <h1 className="mt-0.5 text-2xl font-extrabold text-slate-900 dark:text-white">Choisis ton document</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Au concours, tu as quelques secondes et tu ne vois que les titres.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {documents.map((document, index) => {
          const Icon = document.part === "image" ? ImageIcon : FileText;
          return (
            <button
              key={document.id}
              type="button"
              disabled={!rolled}
              onClick={() => onPick(document.id)}
              className="group min-w-0 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 text-left enabled:cursor-pointer enabled:hover:border-blue-500 dark:enabled:hover:border-sky-400"
            >
              <span className="flex items-center gap-2 text-sm font-bold text-slate-600 dark:text-slate-400">
                <Icon className="w-4 h-4" /> {document.part ? PART_LABELS[document.part] : "Document"}
              </span>
              <span className="mt-1.5 block text-lg font-extrabold leading-7 text-slate-900 dark:text-white group-enabled:group-hover:text-blue-700 dark:group-enabled:group-hover:text-sky-300">
                {rolled ? (
                  document.title
                ) : (
                  <Reel titles={titles[index]} duration={1100 + 600 * index} onEnd={index === documents.length - 1 ? () => setRolled(true) : undefined} />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
