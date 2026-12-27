import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import OpenSearchButton from "@/components/layout/OpenSearchButton";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <div className="page-narrow space-y-4">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Cette page n&apos;existe pas</h1>
      <p className="text-base text-slate-700 dark:text-slate-300">
        Le lien est peut-être ancien, ou l&apos;adresse mal tapée. Cherche le chapitre par son nom, ou repars de l&apos;accueil.
      </p>
      <div className="flex flex-wrap gap-2.5 pt-2">
        <OpenSearchButton />
        <Link
          href="/"
          className="inline-flex items-center px-5 py-3 rounded-xl text-sm font-bold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    </div>
  );
}
