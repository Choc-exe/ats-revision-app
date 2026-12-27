import React from "react";
import { getMdxContent, hasMdx } from "@/lib/content-loader";
import { getAllChapterParams } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import MdxViewer from "@/components/mdx/MdxViewer";

export const generateStaticParams = () =>
  getAllChapterParams().filter(({ subject, chapter }) => hasMdx(subject, chapter, "exercices"));
export const generateMetadata = chapterMetadata("Exercices");

export default async function ExercisesPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "exercices");
  if (!data) return <MissingContent title="Exercices en préparation" />;
  return (
    <MdxViewer source={data.content} variant="exercices" subjectId={subject} chapterId={chapter} />
  );
}
