import React from "react";
import { getQcmData } from "@/lib/content-loader";
import { getAllChapterParams, getChapterById, getSubjectById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import QcmEngine from "@/components/modules/QcmEngine";

export const generateStaticParams = getAllChapterParams;
export const generateMetadata = chapterMetadata("QCM");

export default async function QcmPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const questions = getQcmData(subject, chapter);
  if (questions.length === 0) return <MissingContent title="Pas encore de QCM pour ce chapitre" />;
  const meta = getChapterById(subject, chapter);
  return (
    <QcmEngine
      subjectId={subject}
      subjectTitle={getSubjectById(subject)?.shortTitle ?? ""}
      chapterId={chapter}
      chapterTitle={`${meta?.number}. ${meta?.title}`}
      questions={questions}
    />
  );
}
