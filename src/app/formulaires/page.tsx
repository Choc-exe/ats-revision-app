import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { getFormulaSheet } from "@/lib/content-loader";

export const metadata: Metadata = { title: "Formulaires" };

export default function FormulaSheetsPage() {
  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Formulaires</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          L&apos;essentiel de chaque matière sur une page A4, à imprimer ou à enregistrer en PDF.
        </p>
      </header>
      <ul className="grid sm:grid-cols-2 gap-3">
        {ATS_CURRICULUM.filter((subject) => getFormulaSheet(subject.id)).map((subject) => (
          <li key={subject.id}>
            <Link
              href={`/formulaires/${subject.id}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 font-bold text-slate-900 dark:text-white hover:border-blue-500"
            >
              <FileDown className="w-5 h-5 text-blue-600 dark:text-sky-400" /> {subject.shortTitle}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
