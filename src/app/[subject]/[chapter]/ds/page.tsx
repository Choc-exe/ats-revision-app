import React from "react";
import { getMdxContent } from "@/lib/content-loader";
import DsExamViewer from "@/components/mdx/DsExamViewer";
import DsToolbar from "@/components/mdx/DsToolbar";
import { FileWarning } from "lucide-react";
import { ATS_CURRICULUM, getChapterById } from "@/lib/curriculum";
import { Metadata } from "next";

interface DsPageProps {
  params: Promise<{
    subject: string;
    chapter: string;
  }>;
}

export async function generateStaticParams() {
  const params: { subject: string; chapter: string }[] = [];
  for (const subject of ATS_CURRICULUM) {
    for (const chapter of subject.chapters) {
      if (getMdxContent(subject.id, chapter.id, "ds")) {
        params.push({ subject: subject.id, chapter: chapter.id });
      }
    }
  }
  return params;
}

export default async function DsPage({ params }: DsPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "ds");

  if (!data) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center">
        <FileWarning className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          Aucun DS disponible pour ce chapitre
        </h2>
        <p className="text-sm text-slate-500">
          Ce chapitre ne comporte pas encore de devoir surveillé type concours.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <DsToolbar />
      <DsExamViewer source={data.content} frontmatter={data.frontmatter} />
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subject: string; chapter: string }>;
}): Promise<Metadata> {
  const { subject, chapter } = await params;
  const chapterData = getChapterById(subject, chapter);
  return {
    title: `${chapterData?.title ?? "Chapitre"} — DS Concours | Prépa ATS`,
  };
}
