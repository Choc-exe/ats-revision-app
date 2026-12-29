import { NextResponse } from "next/server";
import { solvedHref } from "@/lib/annales-corrigees";
import { MOCK_EXAM, MOCK_PAPERS } from "@/lib/concours-blanc";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { ORALS } from "@/lib/kholles";
import { getFormulaSheet, getOfficialPapers, getSolvedPapers, hasMdx } from "@/lib/content-loader";

export const dynamic = "force-static";

/** Adresses de toutes les pages de contenu, pour le téléchargement hors ligne. */
export async function GET() {
  const pages = ATS_CURRICULUM.flatMap((subject) =>
    subject.chapters.flatMap((chapter) => {
      const base = `/${subject.id}/${chapter.id}`;
      return [
        `${base}/cours`,
        `${base}/synthese`,
        `${base}/flashcards`,
        `${base}/qcm`,
        ...(hasMdx(subject.id, chapter.id, "exercices") ? [`${base}/exercices`] : []),
        ...(hasMdx(subject.id, chapter.id, "ds") ? [`${base}/ds`] : []),
      ];
    })
  );
  const sheets = ATS_CURRICULUM.filter((s) => getFormulaSheet(s.id)).map((s) => `/formulaires/${s.id}`);
  const papers = MOCK_PAPERS.map((paper) => `/${MOCK_EXAM}/${paper.id}`);
  const orals = ORALS.map((oral) => `/api/kholles/${oral.id}`);
  const official = getOfficialPapers().map(({ year }) => `/annales/anglais/${year}`);
  const solved = getSolvedPapers().map(({ subjectId, year }) => solvedHref(subjectId, year));
  return NextResponse.json([...pages, ...sheets, ...papers, "/annales/anglais", ...official, ...solved, ...orals]);
}
