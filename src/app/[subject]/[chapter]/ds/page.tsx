import React from "react";
import { getMdxContent, hasMdx } from "@/lib/content-loader";
import { getAllChapterParams, getSubjectById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import DsExamViewer from "@/components/mdx/DsExamViewer";
import ExerciseSwitch from "@/components/layout/ExerciseSwitch";

export const generateStaticParams = () =>
  getAllChapterParams().filter(({ subject, chapter }) => hasMdx(subject, chapter, "ds"));
export const generateMetadata = chapterMetadata("DS");

export default async function DsPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "ds");
  if (!data) return <MissingContent title="Pas encore de devoir pour ce chapitre" />;
  return (
    <div className="space-y-4">
      <ExerciseSwitch base={`/${subject}/${chapter}`} active="ds" hasDs hasExercises={hasMdx(subject, chapter, "exercices")} />
      <DsExamViewer
        source={data.content}
        frontmatter={data.frontmatter}
        subjectTitle={getSubjectById(subject)?.shortTitle ?? ""}
        literary={["francais-philosophie", "anglais"].includes(subject)}
      />
    </div>
  );
}
