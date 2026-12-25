import { NextResponse } from "next/server";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { getFlashcardsData } from "@/lib/content-loader";

export const dynamic = "force-static";

/** Toutes les cartes du site, avec leur chapitre, pour la révision du jour. */
export async function GET() {
  return NextResponse.json(
    ATS_CURRICULUM.flatMap((subject) =>
      subject.chapters.flatMap((chapter) =>
        getFlashcardsData(subject.id, chapter.id).map((card) => ({
          ...card,
          subjectId: subject.id,
          chapterId: chapter.id,
        }))
      )
    )
  );
}
