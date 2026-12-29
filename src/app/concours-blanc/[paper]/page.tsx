import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import DsExamViewer from "@/components/mdx/DsExamViewer";
import { formatHour, MOCK_EXAM, MOCK_PAPERS } from "@/lib/concours-blanc";
import { getMockPaper } from "@/lib/content-loader";
import { durationMinutes, readDsScale } from "@/lib/ds";
import { subjectStyle } from "@/lib/subject-style";

interface PaperPageProps {
  params: Promise<{ paper: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () => MOCK_PAPERS.map(({ id }) => ({ paper: id as string }));

const findPaper = async (params: PaperPageProps["params"]) => {
  const { paper } = await params;
  return MOCK_PAPERS.find(({ id }) => id === paper);
};

export async function generateMetadata({ params }: PaperPageProps): Promise<Metadata> {
  return { title: `Concours blanc – ${(await findPaper(params))?.title ?? "Épreuve"}` };
}

export default async function MockPaperPage({ params }: PaperPageProps) {
  const paper = await findPaper(params);
  const data = paper && getMockPaper(paper.id);
  if (!paper || !data) notFound();

  return (
    <div className="pb-16">
      <header className="no-print mb-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-6 py-5">
        <div className="chapter-width">
          <Link
            href={`/${MOCK_EXAM}`}
            className={`inline-flex items-center gap-1.5 text-sm font-bold hover:underline ${subjectStyle(paper.id).text}`}
          >
            <ArrowLeft className="w-4 h-4" />
            Concours blanc
          </Link>
          <h1 className="mt-0.5 text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {paper.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Jour {paper.day}, de {formatHour(paper.start)} à {formatHour(paper.end)}, coefficient {paper.coefficient}
          </p>
        </div>
      </header>
      <div className="px-3 sm:px-6">
        <div className="chapter-width">
          <DsExamViewer
            chapter={{ subjectId: MOCK_EXAM, chapterId: paper.id }}
            scale={readDsScale(data.content, `content/${MOCK_EXAM}/${paper.id}.mdx`, Number(data.frontmatter.points))}
            minutes={durationMinutes(String(data.frontmatter.duration))}
            source={data.content}
            frontmatter={data.frontmatter}
            subjectTitle={paper.title}
            rulesFor={paper.id === "anglais" ? "concours-anglais" : paper.id}
            kind="Concours blanc"
            after={{ href: `/${MOCK_EXAM}`, label: "Voir ta moyenne et tes chapitres à revoir" }}
          />
        </div>
      </div>
    </div>
  );
}
