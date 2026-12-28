import React from "react";
import type { Metadata } from "next";
import MockPlanning from "@/components/exam/MockPlanning";
import { NOTICE } from "@/lib/concours";
import { MOCK_EXAM, MOCK_PAPERS, readReview } from "@/lib/concours-blanc";
import { getMockPaper } from "@/lib/content-loader";
import { durationMinutes, readDsScale } from "@/lib/ds";

export const metadata: Metadata = { title: "Concours blanc" };

export default function MockExamPage() {
  const papers = MOCK_PAPERS.map((paper) => {
    const name = `content/${MOCK_EXAM}/${paper.id}.mdx`;
    const data = getMockPaper(paper.id);
    if (!data) throw new Error(`${name} est absent`);
    if (durationMinutes(String(data.frontmatter.duration)) !== (paper.end - paper.start) * 60) {
      throw new Error(`${name} : la durée ne correspond pas aux horaires de src/lib/concours-blanc.ts`);
    }
    const scale = readDsScale(data.content, name, Number(data.frontmatter.points));
    return { ...paper, review: readReview(data.frontmatter.revoir, scale, name) };
  });

  return (
    <div className="page-narrow space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Concours blanc</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Cinq sujets écrits pour ce site, avec les horaires et les coefficients de la notice {NOTICE.year}. Ils mélangent tous
          les chapitres : fais-les quand ton programme est fini, quelques semaines avant les écrits.
        </p>
      </header>

      <MockPlanning papers={papers} />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        <h2 className="mb-2 text-base font-extrabold text-slate-900 dark:text-white">Comme le jour du concours</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Imprime les sujets à l&apos;avance, sans ouvrir les corrigés. Ni calculatrice, ni document.</li>
          <li>Garde les vrais horaires, avec deux épreuves le même jour.</li>
          <li>Corrige-toi le lendemain et note-toi en bas de chaque sujet : tes chapitres à revoir s&apos;affichent ici.</li>
        </ol>
      </section>
    </div>
  );
}
