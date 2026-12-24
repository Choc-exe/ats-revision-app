import React from "react";
import { notFound } from "next/navigation";
import { getSubjectById, getChapterById } from "@/lib/curriculum";
import { getMdxContent } from "@/lib/content-loader";
import ChapterWorkspace from "@/components/layout/ChapterWorkspace";

// On importe directement TES vraies pages d'origine avec leur graphisme exact !
import CoursPage from "./cours/page";
import SynthesePage from "./synthese/page";
import FlashcardsPage from "./flashcards/page";
import QcmPage from "./qcm/page";
import DsPage from "./ds/page";

interface ChapterLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    subject: string;
    chapter: string;
  }>;
}

export default async function ChapterLayout({ params }: ChapterLayoutProps) {
  const { subject, chapter } = await params;
  const subjectData = getSubjectById(subject);
  const chapterData = getChapterById(subject, chapter);

  if (!subjectData || !chapterData) {
    notFound();
  }

  const hasDs = Boolean(getMdxContent(subject, chapter, "ds"));

  return (
    <ChapterWorkspace
      subjectId={subjectData.id}
      subjectTitle={subjectData.title}
      chapterId={chapterData.id}
      chapterNumber={chapterData.number}
      chapterTitle={chapterData.title}
      courseNode={<CoursPage params={params} />}
      summaryNode={<SynthesePage params={params} />}
      flashcardsNode={<FlashcardsPage params={params} />}
      qcmNode={<QcmPage params={params} />}
      dsNode={hasDs ? <DsPage params={params} /> : undefined}
    />
  );
}