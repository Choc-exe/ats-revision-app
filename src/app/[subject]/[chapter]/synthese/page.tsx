import React from "react";
import { getMdxContent } from "@/lib/content-loader";
import { getAllChapterParams, getChapterById } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import MdxViewer from "@/components/mdx/MdxViewer";

export const generateStaticParams = getAllChapterParams;
export const generateMetadata = chapterMetadata("Fiche");

export default async function SummaryPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const data = getMdxContent(subject, chapter, "summary");
  if (!data) return <MissingContent title="Fiche en préparation" />;
  const meta = getChapterById(subject, chapter);
  return <MdxViewer source={data.content} variant="summary" title={`${meta?.number}. ${meta?.title}`} />;
}
