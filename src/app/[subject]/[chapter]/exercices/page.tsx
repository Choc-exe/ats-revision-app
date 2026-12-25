import React from "react";
import { getMdxContent, hasMdx } from "@/lib/content-loader";
import { getAllChapterParams, getChapterById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import MdxViewer from "@/components/mdx/MdxViewer";
import ExerciseSwitch from "@/components/layout/ExerciseSwitch";

export const generateStaticParams = () =>
  getAllChapterParams().filter(({ subject, chapter }) => hasMdx(subject, chapter, "exercices"));
export const generateMetadata = chapterMetadata("Exercices");

export default async function ExercisesPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "exercices");
  if (!data) return <MissingContent title="Exercices en préparation" />;
  const meta = getChapterById(subject, chapter);
  return (
    <div className="space-y-4">
      <ExerciseSwitch base={`/${subject}/${chapter}`} active="exercices" hasDs={hasMdx(subject, chapter, "ds")} hasExercises />
      <MdxViewer source={data.content} variant="exercices" title={`Exercices – ${meta?.title}`} />
    </div>
  );
}
