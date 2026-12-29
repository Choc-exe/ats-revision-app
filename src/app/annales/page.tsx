import React from "react";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import MockExamLink from "@/components/exam/MockExamLink";
import OfficialLink from "@/components/official/OfficialLink";
import SolvedLink from "@/components/official/SolvedLink";
import { NOTICE, SESSIONS, toConfirm } from "@/lib/concours";
import { getSolvedPapers } from "@/lib/content-loader";

export const metadata: Metadata = { title: "Annales" };

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

const EXAMS = [
  ["Mathématiques", "3 h", "3", "Exercices et partie informatique en Python, sans calculatrice"],
  ["Sciences physiques", "3 h", "3", "Problèmes, sans calculatrice"],
  ["Sciences industrielles", "5 h", "4", "Étude d'un système réel, sans calculatrice"],
  ["Français", "4 h", "2", "Résumé en 120 mots (± 10 %), puis dissertation sur une citation du texte avec les deux œuvres"],
  ["Anglais", "2 h", "2", "QCM : cent questions de grammaire et de vocabulaire, puis 3 ou 4 articles. +3, −1 par erreur, 0 sans réponse"],
];

export default function AnnalesPage() {
  const cell = "px-3 py-2 align-top";
  return (
    <div className="page-narrow space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Annales du concours ATS</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Sujets et rapports de jury publiés sur le site officiel du concours. Depuis la rentrée 2025, le programme a
          changé : certaines questions des anciens sujets ne sont plus au programme.
        </p>
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3" aria-label="Sujets par année">
        {YEARS.map((year) => (
          <a
            key={year}
            href={`https://www.concoursats.fr/annales/annales-ats-${year}.html`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 font-bold text-slate-900 dark:text-white hover:border-blue-500"
          >
            Session {year}
            <ExternalLink className="w-4 h-4 text-slate-400" />
          </a>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Corrigés sur ce site</h2>
        {getSolvedPapers().map(({ subjectId, subjectTitle, year, title }) => (
          <SolvedLink key={`${subjectId}-${year}`} subjectId={subjectId} subjectTitle={subjectTitle} year={year} title={title} />
        ))}
        <OfficialLink />
      </section>
      <MockExamLink />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Épreuves écrites (notice {NOTICE.year})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700 dark:text-slate-200">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-xs">
              <tr>
                {["Épreuve", "Durée", "Coef.", "Contenu"].map((title) => (
                  <th key={title} className={cell}>
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EXAMS.map((row) => (
                <tr key={row[0]} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                  {row.map((value, index) => (
                    <td key={index} className={`${cell} ${index === 0 ? "font-semibold" : ""}`}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-3">
          {SESSIONS.map((s) => `Session ${s.year} : écrits ${s.writtenLabel}, oraux ${s.oralLabel}${toConfirm(s)}. `)}
          À l&apos;oral : maths, physique, SII et anglais, coefficient 2 chacun.{" "}
          <a href={NOTICE.url} target="_blank" rel="noreferrer" className="underline hover:text-blue-600">
            Notice officielle {NOTICE.year}
          </a>
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">Comment s&apos;en servir</h2>
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>Fais le sujet en temps réel, sans calculatrice ni cours.</li>
          <li>Lis ensuite le rapport du jury : il dit ce qui a été raté et ce qui était attendu.</li>
          <li>Note chaque notion oubliée et revois sa fiche sur ce site.</li>
        </ol>
      </section>
    </div>
  );
}
