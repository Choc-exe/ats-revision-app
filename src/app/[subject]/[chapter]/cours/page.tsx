import React from "react";
import { getMdxContent } from "@/lib/content-loader";
import { getAllChapterParams, getChapterById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import MdxViewer from "@/components/mdx/MdxViewer";

export const generateStaticParams = getAllChapterParams;
export const generateMetadata = chapterMetadata("Cours");

export default async function CoursePage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "course");
  if (!data) return <MissingContent title="Cours en préparation" />;
  const meta = getChapterById(subject, chapter);
  return <MdxViewer source={data.content} variant="course" title={`${meta?.number}. ${meta?.title}`} />;
}
