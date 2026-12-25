import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { ATS_CURRICULUM, getSubjectById } from "@/lib/curriculum";
import { getFormulaSheet } from "@/lib/content-loader";
import { mdxComponents, mdxOptions } from "@/components/mdx/MdxViewer";
import PrintPdfButton from "@/components/mdx/PrintPdfButton";

export const dynamicParams = false;
export const generateStaticParams = () =>
  ATS_CURRICULUM.filter((s) => getFormulaSheet(s.id)).map((s) => ({ subject: s.id as string }));

interface PageProps {
  params: Promise<{ subject: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return { title: `Formulaire – ${getSubjectById((await params).subject)?.shortTitle}` };
}

const components = {
  ...mdxComponents,
  h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => <h2 className="formula-title" {...props} />,
  p: (props: React.HTMLAttributes<HTMLParagraphElement>) => <p {...props} />,
  ul: (props: React.HTMLAttributes<HTMLUListElement>) => <ul {...props} />,
};

export default async function FormulaSheetPage({ params }: PageProps) {
  const { subject } = await params;
  const sheet = getFormulaSheet(subject);
  const meta = getSubjectById(subject);
  if (!sheet || !meta) notFound();
  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/formulaires" className="text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline">
          Tous les formulaires
        </Link>
        <PrintPdfButton label="Imprimer (une page A4)" />
      </div>
      <article className="formula-sheet bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6">
        <h1>
          Formulaire {/^[aeiou]/i.test(meta.shortTitle) ? "d’" : "de "}
          {meta.shortTitle.toLowerCase()} – prépa ATS
        </h1>
        <div className="formula-columns">
          <MDXRemote source={sheet.content} components={components} options={mdxOptions} />
        </div>
      </article>
    </div>
  );
}
