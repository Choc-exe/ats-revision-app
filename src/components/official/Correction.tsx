"use client";

import React, { useState } from "react";
import { Check, X } from "lucide-react";
import Segmented from "@/components/layout/Segmented";
import { statusOf, type AnswerStatus, type OfficialItem } from "@/lib/annales-anglais";
import { frenchSpaces } from "@/lib/text";

const badge = "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-lg px-1.5 text-sm font-bold";

/** Corrigé question par question. Le texte des questions reste dans le sujet officiel. */
export default function Correction({ items, answers }: { items: OfficialItem[]; answers: string }) {
  const count = (status: AnswerStatus) => items.filter((item, index) => statusOf(item, answers[index]) === status).length;
  const [filter, setFilter] = useState<AnswerStatus | "all">(() => (count("wrong") > 0 ? "wrong" : "all"));
  const shown = items.flatMap((item, index) => {
    const status = statusOf(item, answers[index]);
    return filter === "all" || filter === status ? [{ item, index, status }] : [];
  });

  return (
    <div className="space-y-3">
      <Segmented
        label="Questions affichées"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "wrong", label: `Fausses (${count("wrong")})` },
          { id: "blank", label: `Vides (${count("blank")})` },
          { id: "all", label: `Toutes (${items.length})` },
        ]}
      />
      {shown.length === 0 && <p className="py-6 text-center text-sm text-slate-600 dark:text-slate-400">Aucune question ici.</p>}
      <ol className="divide-y divide-slate-200 dark:divide-slate-800">
        {shown.map(({ item, index, status }, rank) => (
          <li key={index}>
            {(rank === 0 || shown[rank - 1].item.part !== item.part) && (
              <h3 className="pb-1 pt-4 text-xs font-bold text-slate-600 dark:text-slate-400">{item.part}</h3>
            )}
            <div className="flex gap-3 py-2.5">
              <span className="w-8 shrink-0 pt-1 text-right text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {item.number}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                  {status === "wrong" && (
                    <span className={`${badge} bg-missed text-white`}>
                      <X className="h-3.5 w-3.5" strokeWidth={3} aria-label="Ta réponse, fausse :" /> {answers[index]}
                    </span>
                  )}
                  {[...item.right].map((letter, place) => (
                    <React.Fragment key={letter}>
                      {place > 0 && "ou"}
                      <span className={`${badge} bg-emerald-600 text-white`}>
                        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="Bonne réponse :" /> {letter}
                      </span>
                    </React.Fragment>
                  ))}
                  {status === "blank" && "sans réponse"}
                </p>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{frenchSpaces(item.why)}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
