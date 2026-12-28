import { NextResponse } from "next/server";
import { MOCK_EXAM, MOCK_PAPERS } from "@/lib/concours-blanc";
import { getMdxContent, getMockPaper } from "@/lib/content-loader";
import { getAllChapterParams } from "@/lib/curriculum";
import { toAiText } from "@/lib/plain-text";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [
  ...getAllChapterParams(),
  ...MOCK_PAPERS.map((paper) => ({ subject: MOCK_EXAM, chapter: paper.id as string })),
];

/** Cours et devoir du chapitre, ou épreuve du concours blanc, en texte : à joindre au message préparé pour une IA. */
export async function GET(_request: Request, { params }: { params: Promise<{ subject: string; chapter: string }> }) {
  const { subject, chapter } = await params;
  if (subject === MOCK_EXAM) return NextResponse.json({ course: "", ds: toAiText(getMockPaper(chapter)?.content ?? "") });
  const text = (type: "course" | "ds") => toAiText(getMdxContent(subject, chapter, type)?.content ?? "");
  return NextResponse.json({ course: text("course"), ds: text("ds") });
}
