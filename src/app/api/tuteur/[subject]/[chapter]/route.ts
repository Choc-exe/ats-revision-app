import { NextResponse } from "next/server";
import { getMdxContent } from "@/lib/content-loader";
import { getAllChapterParams } from "@/lib/curriculum";
import { toAiText } from "@/lib/plain-text";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = getAllChapterParams;

/** Cours et devoir du chapitre en texte, à joindre au message préparé pour une IA. */
export async function GET(_request: Request, { params }: { params: Promise<{ subject: string; chapter: string }> }) {
  const { subject, chapter } = await params;
  const text = (type: "course" | "ds") => toAiText(getMdxContent(subject, chapter, type)?.content ?? "");
  return NextResponse.json({ course: text("course"), ds: text("ds") });
}
