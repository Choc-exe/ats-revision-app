import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxComponents, mdxOptions } from "@/components/mdx/MdxViewer";
import { Jury, Partie, Question } from "@/components/official/SolvedParts";
import SolvedSheet from "@/components/official/SolvedSheet";
import { getSolvedPapers } from "@/lib/content-loader";

interface PaperPageProps {
  params: Promise<{ subject: string; year: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = () => getSolvedPapers().map(({ subjectId, year }) => ({ subject: subjectId, year: String(year) }));

const findPaper = async (params: PaperPageProps["params"]) => {
  const { subject, year } = await params;
  return getSolvedPapers().find((paper) => paper.subjectId === subject && String(paper.year) === year);
};

export async function generateMetadata({ params }: PaperPageProps): Promise<Metadata> {
  const paper = await findPaper(params);
  return { title: paper ? `${paper.subjectTitle}, session ${paper.year}` : "Annales" };
}

const components = { ...mdxComponents, Partie, Question, Jury };

export default async function SolvedPaperPage({ params }: PaperPageProps) {
  const found = await findPaper(params);
  if (!found) notFound();
  const { content, ...paper } = found;
  return (
    <SolvedSheet paper={paper}>
      <MDXRemote source={content} components={components} options={mdxOptions} />
    </SolvedSheet>
  );
}
