import { redirect } from "next/navigation";
import { getAllChapterParams } from "@/lib/curriculum";

export const generateStaticParams = getAllChapterParams;

export default async function ChapterIndex({ params }: { params: Promise<{ subject: string; chapter: string }> }) {
  const { subject, chapter } = await params;
  redirect(`/${subject}/${chapter}/cours`);
}
