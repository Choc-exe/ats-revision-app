import React from "react";
import { getMdxContent, hasMdx } from "@/lib/content-loader";
import { getAllChapterParams, getSubjectById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import DsExamViewer from "@/components/mdx/DsExamViewer";
import { durationMinutes, readDsScale } from "@/lib/ds";

export const generateStaticParams = () =>
  getAllChapterParams().filter(({ subject, chapter }) => hasMdx(subject, chapter, "ds"));
export const generateMetadata = chapterMetadata("DS");

export default async function DsPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "ds");
  if (!data) return <MissingContent title="Pas encore de devoir pour ce chapitre" />;
  return (
    <div className="space-y-4">
      <DsExamViewer
        chapter={{ subjectId: subject, chapterId: chapter }}
        scale={readDsScale(data.content, `content/${subject}/${chapter}/ds.mdx`, Number(data.frontmatter.points ?? 20))}
        minutes={durationMinutes(String(data.frontmatter.duration ?? "1h30"))}
        source={data.content}
        frontmatter={data.frontmatter}
        subjectTitle={getSubjectById(subject)?.shortTitle ?? ""}
        literary={["francais-philosophie", "anglais"].includes(subject)}
      />
    </div>
  );
}
