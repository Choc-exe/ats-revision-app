import React from "react";
import { getFlashcardsData } from "@/lib/content-loader";
import { getAllChapterParams } from "@/lib/curriculum";
import { chapterMetadata, MissingContent, type ChapterPageProps } from "@/lib/chapter-page";
import FlashcardDeck from "@/components/modules/FlashcardDeck";

export const generateStaticParams = getAllChapterParams;
export const generateMetadata = chapterMetadata("Cartes");

export default async function FlashcardsPage({ params }: ChapterPageProps) {
  const { subject, chapter } = await params;
  const cards = getFlashcardsData(subject, chapter);
  if (cards.length === 0) return <MissingContent title="Pas encore de carte pour ce chapitre" />;
  return <FlashcardDeck subjectId={subject} chapterId={chapter} cards={cards} />;
}
