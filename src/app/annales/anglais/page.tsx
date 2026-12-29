import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import OfficialList from "@/components/official/OfficialList";
import { itemsOf } from "@/lib/annales-anglais";
import { getOfficialPapers } from "@/lib/content-loader";
import { LANGUAGE_POINTS } from "@/lib/english";

export const metadata: Metadata = { title: "Vrais sujets d'anglais" };

export default function OfficialEnglishListPage() {
  const papers = getOfficialPapers();
  const items = papers.flatMap(itemsOf);
  const averages = Object.entries(LANGUAGE_POINTS)
    .map(([point, { label }]) => ({ point, label, average: items.filter((item) => item.point === point).length / papers.length }))
    .sort((a, b) => b.average - a.average);
  const years = `${papers[papers.length - 1].year} à ${papers[0].year}`;

  return (
    <div className="page-narrow space-y-6">
      <header>
        <Link
          href="/annales"
          className="-ml-1 inline-flex items-center gap-0.5 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Annales
        </Link>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Vrais sujets d&apos;anglais</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choisis une session. Tu lis le sujet officiel, tu coches tes réponses ici, puis tu vois ta note avec le barème du
          concours et une explication pour chaque question.
        </p>
      </header>

      <OfficialList
        papers={papers.map(({ year, mean, parts }) => ({
          year,
          mean,
          count: parts.reduce((sum, part) => sum + part.answers.length, 0),
          texts: parts.length - 1,
        }))}
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Ce qui tombe le plus</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Nombre moyen de questions sur les cent de grammaire et de vocabulaire, sessions {years}. Clique sur un point pour
          faire vingt QCM dessus.
        </p>
        <ul className="mt-4">
          {averages.map(({ point, label, average }) => (
            <li key={point}>
              <Link
                href={`/entrainement-anglais?points=${point}`}
                className="group -mx-2 grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-x-4 rounded-lg px-2 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 sm:grid-cols-[15rem_minmax(0,1fr)_3rem]"
              >
                <span className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                  {label}
                </span>
                <span
                  aria-hidden
                  className="order-last col-span-2 mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 sm:order-none sm:col-span-1 sm:mt-0"
                >
                  <span
                    className="block h-full rounded-full bg-slate-600 dark:bg-slate-300"
                    style={{ width: `${(100 * average) / averages[0].average}%` }}
                  />
                </span>
                <span className="text-right font-bold tabular-nums text-slate-900 dark:text-white">
                  {average.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-slate-600 dark:text-slate-400">
        Les sujets restent sur le site officiel du concours. Le corrigé et le classement par point de langue ont été écrits
        pour ce site, car le concours ne publie pas les bonnes réponses.
      </p>
    </div>
  );
}
