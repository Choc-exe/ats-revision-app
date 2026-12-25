import React from "react";
import type { Metadata } from "next";
import { FileWarning } from "lucide-react";
import { getChapterById } from "@/lib/curriculum";

export interface ChapterPageProps {
  params: Promise<{ subject: string; chapter: string }>;
}

/** Titre d'onglet du navigateur : « Fiche – Nombres complexes ». */
export function chapterMetadata(label: string) {
  return async ({ params }: ChapterPageProps): Promise<Metadata> => {
    const { subject, chapter } = await params;
    return { title: `${label} – ${getChapterById(subject, chapter)?.title ?? "Chapitre"}` };
  };
}

export function MissingContent({ title }: { title: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center">
      <FileWarning className="w-8 h-8 text-slate-400 mx-auto mb-3" />
      <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
    </div>
  );
}
