import React from "react";
import { notFound } from "next/navigation";
import { getSubjectById, getChapterById, getAllChapterParams } from "@/lib/curriculum";
import { hasMdx } from "@/lib/content-loader";
import ChapterWorkspace from "@/components/layout/ChapterWorkspace";

export const dynamicParams = false;
export const generateStaticParams = getAllChapterParams;

interface ChapterLayoutProps {
  children: React.ReactNode;
  params: Promise<{ subject: string; chapter: string }>;
}

/** En-tête et onglets d'un chapitre. Chaque onglet est une page : elle n'est chargée qu'à l'ouverture. */
export default async function ChapterLayout({ children, params }: ChapterLayoutProps) {
  const { subject, chapter } = await params;
  const subjectData = getSubjectById(subject);
  const chapterData = getChapterById(subject, chapter);
  if (!subjectData || !chapterData) notFound();

  return (
    <ChapterWorkspace
      subjectId={subjectData.id}
      subjectTitle={subjectData.title}
      chapterId={chapterData.id}
      chapterNumber={chapterData.number}
      chapterTitle={chapterData.title}
      hasExercises={hasMdx(subject, chapterData.id, "exercices")}
      hasDs={hasMdx(subject, chapterData.id, "ds")}
    >
      {children}
    </ChapterWorkspace>
  );
}
