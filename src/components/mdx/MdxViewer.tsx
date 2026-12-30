import React from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import type { MdxFile } from "@/lib/content-loader";
import CriticalFormula from "./CriticalFormula";
import WarningBox from "./WarningBox";
import SchemaPlaceholder from "./SchemaPlaceholder";
import PythonSandbox from "./PythonSandbox";
import PrintPdfButton from "./PrintPdfButton";
import DsSolution from "./DsSolution";
import Choix from "./Choix";
import ScrollHints from "./ScrollHints";
import { extractText } from "./extract-text";
import { remarkHeadingIds, remarkFrench } from "./heading-ids";
import { rehypeFormulaHtml, rehypeFormulaLines } from "./formula-lines";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { subjectInk, subjectStyle } from "@/lib/subject-style";

type Props<T> = React.HTMLAttributes<T>;

/**
 * Sauts de page à l'impression : un texte qui annonce la suite (« : ») reste avec elle,
 * et une phrase qui continue une formule (« où γ est… ») reste avec la formule.
 */
function printBreaks(children: React.ReactNode): string {
  const text = extractText(children).trim();
  return `${/^(?:[a-zà-ÿ]|Avec )/.test(text) ? "keep-previous" : ""} ${text.endsWith(":") ? "keep-next" : ""}`;
}

/** Mise en forme commune aux cours, fiches, exercices et devoirs. */
export const mdxComponents = {
  CriticalFormula,
  WarningBox,
  SchemaPlaceholder,
  DsSolution,
  Choix,
  Formula: ({ className, html }: { className: string; html: string; text: string }) => (
    <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
  ),

  // Le titre du chapitre est déjà dans l'en-tête de la page.
  h1: () => null,
  h2: ({ children, ...props }: Props<HTMLHeadingElement>) => (
    <h2
      className="scroll-mt-20 text-xl font-bold text-slate-900 dark:text-slate-100 mt-10 mb-4 flex items-start gap-2.5"
      {...props}
    >
      {/* Trait à la couleur de la matière, donnée par la page (« tint ») */}
      <span className="w-1.5 h-5 mt-1 rounded-full bg-[var(--tint,currentColor)] inline-block shrink-0" />
      <span className="min-w-0">{children}</span>
    </h2>
  ),
  h3: (props: Props<HTMLHeadingElement>) => (
    <h3 className="scroll-mt-20 text-base font-bold text-slate-800 dark:text-slate-200 mt-6 mb-2" {...props} />
  ),
  strong: (props: Props<HTMLElement>) => (
    <strong className="font-bold text-slate-900 dark:text-white" {...props} />
  ),
  p: (props: Props<HTMLParagraphElement>) => (
    <p className={`text-slate-700 leading-[1.75] mb-4 ${printBreaks(props.children)}`} {...props} />
  ),
  ul: (props: Props<HTMLUListElement>) => (
    <ul className="list-disc list-outside pl-5 sm:pl-6 space-y-2 mb-5 text-slate-700 leading-[1.75]" {...props} />
  ),
  ol: (props: Props<HTMLOListElement>) => (
    <ol className="list-decimal list-outside pl-5 sm:pl-6 space-y-2 mb-5 text-slate-700 leading-[1.75]" {...props} />
  ),
  // Un lien vers un autre site s'ouvre à part : l'élève garde sa page.
  a: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      className="font-semibold text-blue-700 dark:text-sky-300 underline underline-offset-2"
      {...(props.href?.startsWith("http") && { target: "_blank", rel: "noreferrer" })}
      {...props}
    />
  ),
  hr: () => <hr className="my-8 border-slate-200" />,
  blockquote: (props: Props<HTMLQuoteElement>) => (
    <blockquote
      className="my-4 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-4 py-3 text-sm text-slate-800 dark:text-slate-200 [&>p:last-child]:mb-0"
      {...props}
    />
  ),

  pre: ({ children }: Props<HTMLPreElement>) => {
    const child = React.Children.toArray(children)[0];
    const language = React.isValidElement(child)
      ? String((child.props as { className?: string }).className ?? "")
      : "";
    const code = extractText(children);
    if (language.includes("language-python")) return <PythonSandbox initialCode={code} />;
    return (
      <div className="my-6">
        <pre className="rounded-xl bg-slate-900 text-emerald-300 font-mono text-sm p-4 overflow-x-auto border border-slate-700">
          <code>{code}</code>
        </pre>
      </div>
    );
  },
  code: (props: Props<HTMLElement>) => (
    <code
      className="inline-code font-mono text-[0.8125rem] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold break-words"
      {...props}
    />
  ),

  table: (props: React.TableHTMLAttributes<HTMLTableElement>) => (
    <div className="table-scroll my-6 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
      <table className="w-full border-collapse text-left text-xs sm:text-sm" {...props} />
    </div>
  ),
  thead: (props: Props<HTMLTableSectionElement>) => (
    <thead
      className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold border-b border-slate-200 dark:border-slate-700"
      {...props}
    />
  ),
  tr: (props: Props<HTMLTableRowElement>) => (
    <tr
      className="border-b border-slate-200/80 dark:border-slate-800 last:border-b-0 even:bg-slate-50/60 dark:even:bg-slate-800/30"
      {...props}
    />
  ),
  th: (props: React.ThHTMLAttributes<HTMLTableCellElement>) => <th className="px-3.5 py-2.5 font-bold" {...props} />,
  td: (props: React.TdHTMLAttributes<HTMLTableCellElement>) => (
    <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-200" {...props} />
  ),
};

export const mdxOptions = {
  mdxOptions: {
    remarkPlugins: [remarkGfm, remarkMath, remarkFrench, remarkHeadingIds],
    rehypePlugins: [[rehypeKatex, { strict: false }], rehypeFormulaLines, rehypeFormulaHtml],
  },
} as React.ComponentProps<typeof MDXRemote>["options"];

const VARIANTS: Record<Exclude<MdxFile, "ds">, { label: string; pdf: string; print: string }> = {
  course: { label: "Cours complet", pdf: "Cours en PDF", print: "Cours" },
  summary: { label: "Fiche de synthèse", pdf: "Fiche en PDF", print: "Fiche" },
  exercices: { label: "Exercices corrigés, du plus simple au niveau concours", pdf: "Exercices en PDF", print: "Exercices" },
};

interface MdxViewerProps {
  source: string;
  variant: Exclude<MdxFile, "ds">;
  subjectId: string;
  chapterId: string;
}

export default function MdxViewer({ source, variant, subjectId, chapterId }: MdxViewerProps) {
  const { label, pdf, print } = VARIANTS[variant];
  const chapter = getChapterById(subjectId, chapterId);
  const place = `${getSubjectById(subjectId)?.title}, chapitre ${Number(chapter?.number)}`;

  return (
    <article
      data-print={variant}
      style={{ "--subject-ink": subjectInk(subjectId) } as React.CSSProperties}
      className={`${subjectStyle(subjectId).tint} print-article min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 md:p-10 text-base sm:text-[1.0625rem]`}
    >
      {/* Titre imprimé en haut du PDF : à l'écran, il est déjà dans l'en-tête. */}
      <div className="print-title hidden">
        <p className="print-place">
          <span>{place}</span>
          <span>{print}</span>
        </p>
        <h1>{chapter?.title}</h1>
      </div>
      <div className="no-print flex items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{label}</span>
        <PrintPdfButton label={pdf} running={`${place} : ${chapter?.title}`} />
      </div>
      <MDXRemote source={source} components={mdxComponents} options={mdxOptions} />
      <ScrollHints />
    </article>
  );
}
