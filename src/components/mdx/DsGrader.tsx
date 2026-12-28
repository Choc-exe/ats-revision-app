"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { formatScore, type DsItem } from "@/lib/ds";
import { homeworkPrompt } from "@/lib/tutor";
import { chapterKey, getDsRecords, saveDsRecord, type DsRecord } from "@/lib/srs-storage";
import AiLinks from "@/components/pedagogy/AiLinks";

interface DsGraderProps {
  subjectId: string;
  chapterId: string;
  subjectTitle: string;
  title: string;
  scale: DsItem[];
}

const SHARES = [
  { value: 0, label: "0" },
  { value: 0.5, label: "Moitié" },
  { value: 1, label: "Tout" },
];

/** L'élève se note question par question ; le résultat compte dans le niveau du chapitre. */
export default function DsGrader({ subjectId, chapterId, subjectTitle, title, scale }: DsGraderProps) {
  const key = chapterKey(subjectId, chapterId);
  const [shares, setShares] = useState<(number | null)[]>(() => scale.map(() => null));
  const [saved, setSaved] = useState<DsRecord | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [text, setText] = useState<string | null>(null);

  useEffect(() => setSaved(getDsRecords()[key] ?? null), [key]);

  const done = shares.filter((share) => share !== null).length;
  const total = scale.reduce((sum, item) => sum + item.max, 0);
  const earned = scale.reduce((sum, item, index) => sum + item.max * (shares[index] ?? 0), 0);
  // Le barème d'un vrai devoir dépasse 20 points : la note est ramenée à 20.
  const score = Math.round((200 * earned) / total) / 10;
  const parts = [...new Set(scale.map((item) => item.part))];
  const save = () => {
    const record: DsRecord = {
      score,
      max: 20,
      date: Date.now(),
      missed: scale.filter((_, index) => (shares[index] ?? 0) < 1).map((item) => item.label),
    };
    saveDsRecord(key, record);
    setSaved(record);
    setJustSaved(true);
  };
  const loadText = () => {
    if (text !== null) return;
    fetch(`/api/tuteur/${subjectId}/${chapterId}`)
      .then((response) => response.json())
      .then((data: { ds: string }) => setText(data.ds))
      .catch(() => setText(""));
  };

  const box = "rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 sm:p-5";
  return (
    <div className="no-print mt-10 space-y-4">
      <section className={`${box} space-y-3`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Note-toi</h2>
          {saved && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Dernière note : {formatScore(saved.score)} / 20, le {new Date(saved.date).toLocaleDateString("fr-FR")}
            </p>
          )}
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Ouvre le corrigé et donne-toi les points. « Moitié » : bonne méthode, mais une erreur ou une justification manque.
          Une question pas traitée vaut 0.
        </p>
        {parts.map((part) => (
          <div key={part}>
            {part !== scale[0].label && <h3 className="text-sm font-bold text-slate-900 dark:text-white">{part}</h3>}
            <ul className="grid gap-x-8 lg:grid-cols-2">
              {scale.map(
                (item, index) =>
                  item.part === part && (
                    <li
                      key={item.label}
                      className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-slate-200 dark:border-slate-700 py-1.5"
                    >
                      <span className="text-sm text-slate-800 dark:text-slate-200">
                        {item.label}{" "}
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          ({formatScore(item.max)} pt{item.max > 1 ? "s" : ""})
                        </span>
                      </span>
                      <span className="flex gap-1" role="group" aria-label={`Points pour : ${item.label}`}>
                        {SHARES.map((share) => (
                          <button
                            key={share.value}
                            type="button"
                            aria-pressed={shares[index] === share.value}
                            onClick={() => {
                              setShares((all) => all.map((value, i) => (i === index ? share.value : value)));
                              setJustSaved(false);
                            }}
                            className={`min-w-12 px-2 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                              shares[index] === share.value
                                ? "bg-blue-600 border-blue-600 text-white"
                                : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {share.label}
                          </button>
                        ))}
                      </span>
                    </li>
                  )
              )}
            </ul>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-extrabold text-slate-900 dark:text-white">
            {formatScore(score)} / 20
            {total !== 20 && (
              <span className="ml-2 text-sm font-semibold text-slate-600 dark:text-slate-400">
                {formatScore(earned)} points sur {formatScore(total)}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {done > 0 && done < scale.length && (
              <button
                type="button"
                onClick={() => setShares((all) => all.map((value) => value ?? 0))}
                className="py-2 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
              >
                {done === scale.length - 1 ? "Mettre 0 à la dernière" : `Mettre 0 aux ${scale.length - done} autres`}
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={done < scale.length}
              className="px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer disabled:cursor-default"
            >
              {done < scale.length ? `Encore ${scale.length - done} à noter` : "Enregistrer ma note"}
            </button>
          </div>
        </div>
        {justSaved && saved && (
          <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
            {saved.missed.length === 0
              ? "Tout est juste. Refais ce devoir dans un mois pour vérifier."
              : `À refaire sans regarder le corrigé : ${saved.missed.join(" ; ")}.`}{" "}
            <Link href="/agent" className="font-semibold text-blue-700 dark:text-sky-300 underline">
              L&apos;agent de révision en tient compte
            </Link>
            .
          </p>
        )}
      </section>

      <details className={box} onToggle={(event) => event.currentTarget.open && loadText()}>
        <summary className="text-base font-extrabold text-slate-900 dark:text-white cursor-pointer">
          Faire corriger ma copie par une IA
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Prends ta copie en photo. Le message contient le sujet, le corrigé et le barème : colle-le, ajoute tes
            photos, envoie.
          </p>
          <AiLinks prompt={homeworkPrompt(subjectTitle, title, total, text ?? "")} disabled={!text} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Une IA peut mal lire une écriture ou se tromper de points : compare avec le corrigé.
          </p>
        </div>
      </details>
    </div>
  );
}
