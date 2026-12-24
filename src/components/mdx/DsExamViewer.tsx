import React from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import CriticalFormula from "./CriticalFormula";
import WarningBox from "./WarningBox";
import SchemaPlaceholder from "./SchemaPlaceholder";
import PythonSandbox from "./PythonSandbox";
import DsSolution from "./DsSolution";

interface DsExamViewerProps {
  source: string;
  frontmatter: Record<string, unknown>;
}

function extractTextFromChildren(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromChildren).join("");
  if (React.isValidElement(node)) {
    return extractTextFromChildren(
      (node.props as { children?: React.ReactNode }).children
    );
  }
  return "";
}

/**
 * Extrait le barème entre parenthèses à la fin d'un titre de partie
 * ex: "Partie I — Descente freinée (7 points)" -> { cleanTitle, ptsLabel: "7 pts" }
 */
function splitTrailingPoints(children: React.ReactNode): {
  content: React.ReactNode;
  points: string | null;
} {
  const fullText = extractTextFromChildren(children).trim();
  const match = fullText.match(/^(.*?)\s*\((\d+(?:[.,]\d+)?)\s*(points?|pts?)\)\s*$/i);
  if (!match) {
    return { content: children, points: null };
  }
  const cleanTitle = match[1].trim();
  const val = match[2];
  return {
    content: cleanTitle,
    points: `${val} pt${Number(val.replace(",", ".")) > 1 ? "s" : ""}`,
  };
}

/**
 * Extrait un marqueur de barème au début d'une question (ex: "**(2 pts)** Énoncé...")
 * ou juste après le titre en gras d'un corrigé (ex: "**Titre** (2 pts) :")
 * pour l'afficher proprement dans une colonne de marge droite.
 */
function extractQuestionPoints(children: React.ReactNode): {
  cleanedChildren: React.ReactNode;
  points: string | null;
} {
  const arr = React.Children.toArray(children);
  if (arr.length === 0) return { cleanedChildren: children, points: null };

  let foundPoints: string | null = null;
  const ptsRegexLeading = /^\s*\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*/i;
  const ptsRegexExact = /^\s*\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*$/i;

  const processNode = (node: React.ReactNode, index: number): React.ReactNode => {
    // Cas 1 : <strong>(2 pts)</strong> en début de question
    if (
      !foundPoints &&
      index <= 1 &&
      React.isValidElement(node) &&
      typeof node.type === "string" &&
      node.type === "strong"
    ) {
      const txt = extractTextFromChildren(
        (node.props as { children?: React.ReactNode }).children
      );
      const m = txt.match(ptsRegexExact);
      if (m) {
        const val = m[1];
        foundPoints = `${val} pt${Number(val.replace(",", ".")) > 1 ? "s" : ""}`;
        return null;
      }
    }

    // Cas 2 : texte brut contenant "(2 pts)" en début de nœud ou après le titre en gras
    if (!foundPoints && index <= 2 && typeof node === "string") {
      const mLead = node.match(ptsRegexLeading);
      if (mLead) {
        const val = mLead[1];
        foundPoints = `${val} pt${Number(val.replace(",", ".")) > 1 ? "s" : ""}`;
        return node.replace(ptsRegexLeading, "");
      }
      const mMid = node.match(/\s*\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*:/i);
      if (mMid) {
        const val = mMid[1];
        foundPoints = `${val} pt${Number(val.replace(",", ".")) > 1 ? "s" : ""}`;
        return node.replace(mMid[0], " :");
      }
    }

    // Cas 3 : MDX enveloppe parfois le contenu d'un <li> dans un <p>
    if (
      !foundPoints &&
      index === 0 &&
      React.isValidElement(node) &&
      (node.props as { children?: React.ReactNode })?.children
    ) {
      const inner = extractQuestionPoints(
        (node.props as { children?: React.ReactNode }).children
      );
      if (inner.points) {
        foundPoints = inner.points;
        return React.cloneElement(
          node as React.ReactElement<{ children?: React.ReactNode }>,
          undefined,
          inner.cleanedChildren
        );
      }
    }

    return node;
  };

  const nextArr = arr
    .map((n, i) => processNode(n, i))
    .filter((n) => n !== null);

  return { cleanedChildren: nextArr, points: foundPoints };
}

const dsComponents = {
  CriticalFormula,
  WarningBox,
  SchemaPlaceholder,
  DsSolution,
  h1: () => null,

  // Titre de Partie style sujet officiel avec filet et barème aligné à droite
  h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
    const { content, points } = splitTrailingPoints(props.children);
    return (
      <div className="mt-10 mb-5 pt-2 border-b-2 border-slate-800 dark:border-slate-300 pb-2 flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-base sm:text-lg font-bold uppercase tracking-wide text-slate-900 dark:text-white">
          {content}
        </h2>
        {points && (
          <span className="shrink-0 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-sm tabular-nums">
            {points}
          </span>
        )}
      </div>
    );
  },

  h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h3
      className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-5 mb-2 uppercase tracking-wide"
      {...props}
    />
  ),

  strong: (props: React.HTMLAttributes<HTMLElement>) => (
    <strong
      className="font-bold text-slate-900 dark:text-white"
      {...props}
    />
  ),

  p: (props: React.HTMLAttributes<HTMLParagraphElement>) => (
    <p
      className="text-[15px] text-slate-800 dark:text-slate-200 leading-7 mb-3.5"
      {...props}
    />
  ),

  // Listes numérotées de questions d'épreuve
  ol: (props: React.OlHTMLAttributes<HTMLOListElement>) => (
    <ol
      className="list-decimal list-outside pl-6 space-y-3.5 my-4 text-[15px] text-slate-800 dark:text-slate-200 marker:font-bold marker:text-slate-900 dark:marker:text-slate-100"
      {...props}
    />
  ),

  ul: (props: React.HTMLAttributes<HTMLUListElement>) => (
    <ul
      className="list-disc list-outside pl-5 space-y-2 my-3 text-[15px] text-slate-800 dark:text-slate-200"
      {...props}
    />
  ),

  li: (props: React.LiHTMLAttributes<HTMLLIElement>) => {
    const { cleanedChildren, points } = extractQuestionPoints(props.children);
    if (!points) {
      return <li className="leading-7 pl-1">{props.children}</li>;
    }
    return (
      <li className="leading-7 pl-1">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 [&>p:last-child]:mb-0">
            {cleanedChildren}
          </div>
          <span className="no-break shrink-0 mt-1 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 rounded-sm tabular-nums">
            {points}
          </span>
        </div>
      </li>
    );
  },

  hr: () => (
    <hr className="my-7 border-slate-300 dark:border-slate-700 border-dashed" />
  ),

  blockquote: (props: React.BlockquoteHTMLAttributes<HTMLQuoteElement>) => (
    <blockquote
      className="my-4 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-4 py-3 text-sm text-slate-800 dark:text-slate-200 [&>p:last-child]:mb-0"
      {...props}
    />
  ),

  table: (props: React.TableHTMLAttributes<HTMLTableElement>) => (
    <div className="my-5 overflow-x-auto border border-slate-300 dark:border-slate-700">
      <table
        className="w-full border-collapse text-left text-xs sm:text-sm"
        {...props}
      />
    </div>
  ),
  thead: (props: React.HTMLAttributes<HTMLTableSectionElement>) => (
    <thead
      className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold border-b border-slate-300 dark:border-slate-700"
      {...props}
    />
  ),
  tr: (props: React.HTMLAttributes<HTMLTableRowElement>) => (
    <tr
      className="border-b border-slate-200 dark:border-slate-800 last:border-b-0"
      {...props}
    />
  ),
  th: (props: React.ThHTMLAttributes<HTMLTableCellElement>) => (
    <th
      className="px-3.5 py-2 font-bold border-r border-slate-200 dark:border-slate-700 last:border-r-0"
      {...props}
    />
  ),
  td: (props: React.TdHTMLAttributes<HTMLTableCellElement>) => (
    <td
      className="px-3.5 py-2 text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 last:border-r-0"
      {...props}
    />
  ),

  pre: (props: React.HTMLAttributes<HTMLPreElement>) => {
    const child = React.Children.toArray(props.children)[0];
    const isPython =
      React.isValidElement(child) &&
      typeof (child.props as any)?.className === "string" &&
      ((child.props as any).className as string).includes("language-python");
    if (isPython) {
      return <PythonSandbox initialCode={extractTextFromChildren(props.children)} />;
    }
    return (
      <pre
        className="rounded-lg bg-slate-900 text-emerald-300 font-mono text-sm p-4 overflow-x-auto my-5 border border-slate-700"
        {...props}
      />
    );
  },

  code: (props: React.HTMLAttributes<HTMLElement>) => (
    <code
      className="inline-code font-mono text-[13px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-semibold"
      {...props}
    />
  ),
};

export default function DsExamViewer({
  source,
  frontmatter,
}: DsExamViewerProps) {
  const title =
    typeof frontmatter?.title === "string"
      ? frontmatter.title
      : "Épreuve Écrite de Physique-Chimie";
  const duration =
    typeof frontmatter?.duration === "string" ? frontmatter.duration : "1h30";
  const totalPoints =
    typeof frontmatter?.points === "number" ||
    typeof frontmatter?.points === "string"
      ? String(frontmatter.points)
      : "20";

  return (
    <article className="print-article bg-white dark:bg-slate-900 rounded-lg border-2 border-slate-300 dark:border-slate-700 shadow-sm p-5 sm:p-8 md:p-12">
      {/* Cartouche officiel d'en-tête type Concours ATS */}
      <div className="mb-8 border-2 border-slate-800 dark:border-slate-300">
        <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-slate-800 dark:border-slate-300 bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
          <div className="px-4 py-2.5 sm:col-span-2 border-b sm:border-b-0 sm:border-r border-slate-800 dark:border-slate-300">
            Concours ATS • Épreuve Écrite de Physique-Chimie
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between sm:justify-end gap-4 font-mono">
            <span>Durée : {duration}</span>
            <span>Barème : / {totalPoints}</span>
          </div>
        </div>

        <div className="px-5 py-5 text-center space-y-2">
          <h1 className="font-serif text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
            Calculatrice autorisée • Documents interdits • Rédaction exigée : système, référentiel, bilans et résultats en unités SI.
          </p>
        </div>
      </div>

      <MDXRemote
        source={source}
        components={dsComponents}
        options={{
          mdxOptions: {
            remarkPlugins: [remarkGfm, remarkMath],
            rehypePlugins: [rehypeKatex],
          },
        }}
      />
    </article>
  );
}
