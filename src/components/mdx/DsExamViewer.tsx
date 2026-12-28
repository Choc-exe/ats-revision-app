import React from "react";
import { MDXRemote } from "next-mdx-remote/rsc";
import { formatDuration, type DsItem } from "@/lib/ds";
import DsGrader from "./DsGrader";
import DsToolbar from "./DsToolbar";
import ScrollHints from "./ScrollHints";
import { extractText } from "./extract-text";
import { mdxComponents, mdxOptions } from "./MdxViewer";

interface DsExamViewerProps {
  chapter: { subjectId: string; chapterId: string };
  scale: DsItem[];
  minutes: number;
  source: string;
  frontmatter: Record<string, unknown>;
  subjectTitle: string;
}

/** Consignes d'un vrai sujet. */
const RULES = [
  "Calculatrice et documents interdits, comme au concours.",
  "Les parties sont indépendantes, sauf indication contraire : commence par celle que tu veux.",
  "Tu peux admettre un résultat donné par l'énoncé pour continuer, en le disant sur ta copie.",
  "Encadre tes résultats. Une valeur sans unité est comptée fausse.",
];
/** Consignes propres à une matière. */
const SUBJECT_RULES: Record<string, string[]> = {
  mathematiques: [
    RULES[0],
    "Les exercices sont indépendants : commence par celui que tu veux.",
    RULES[2],
    "Encadre tes résultats. Cite les théorèmes utilisés et vérifie leurs hypothèses.",
  ],
  informatique: [
    "Ordinateur, calculatrice et documents interdits, comme au concours.",
    RULES[1],
    "Tu peux utiliser une fonction demandée plus haut, même si tu ne l'as pas écrite.",
    "Soigne les décalages au début des lignes : en Python, ils font partie du code.",
  ],
  "francais-philosophie": [
    "Aucun document, comme au concours.",
    "Garde dix minutes pour te relire : la langue compte dans la note.",
  ],
  anglais: [
    "Aucun document ni dictionnaire, comme au concours.",
    "QCM : une seule bonne réponse par question. Ici, une erreur ne retire pas de point.",
    "Ne reste pas bloqué : passe à la question suivante et reviens à la fin.",
  ],
};

/** Les quatre réponses d'une question de QCM, sur 4, 2 ou 1 colonnes selon leur longueur. */
function Choix({ a, b, c, d }: Record<"a" | "b" | "c" | "d", string>) {
  const longest = Math.max(a.length, b.length, c.length, d.length);
  const columns =
    longest <= 14
      ? "grid-cols-2 sm:grid-cols-4"
      : longest <= 20
        ? "grid-cols-2 print:grid-cols-4"
        : longest <= 42
          ? "sm:grid-cols-2"
          : "";
  return (
    <span className={`choix -mt-2 mb-1 grid gap-x-4 gap-y-0.5 text-[15px] leading-6 ${columns}`}>
      {[a, b, c, d].map((answer, index) => (
        <span key={answer} className="flex gap-2">
          <span className="font-bold text-slate-900 dark:text-white">{"ABCD"[index]}.</span>
          <span>{answer}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * Extrait le barème entre parenthèses à la fin d'un titre de partie
 * ex: "Partie I — Descente freinée (7 points)" -> { cleanTitle, ptsLabel: "7 pts" }
 */
function splitTrailingPoints(children: React.ReactNode): {
  content: React.ReactNode;
  points: string | null;
} {
  const fullText = extractText(children).trim();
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
  // Une question suivie d'un tableau ou d'une formule commence par un retour à la ligne.
  while (typeof arr[0] === "string" && !arr[0].trim()) arr.shift();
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
      const txt = extractText(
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
  ...mdxComponents,
  Choix,

  // Titre de Partie style sujet officiel avec filet et barème aligné à droite
  h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
    const { content, points } = splitTrailingPoints(props.children);
    return (
      <div className="mt-10 mb-5 pt-2 border-b-2 border-slate-800 dark:border-slate-300 pb-2 flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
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
      className="text-base font-bold text-slate-900 dark:text-slate-100 mt-5 mb-2"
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
      className="text-base text-slate-800 dark:text-slate-200 leading-7 mb-3.5"
      {...props}
    />
  ),

  // Listes numérotées de questions d'épreuve
  ol: (props: React.OlHTMLAttributes<HTMLOListElement>) => (
    <ol
      className="list-decimal list-outside pl-8 space-y-3.5 my-4 text-base text-slate-800 dark:text-slate-200 marker:font-bold marker:text-slate-900 dark:marker:text-slate-100"
      {...props}
    />
  ),

  ul: (props: React.HTMLAttributes<HTMLUListElement>) => (
    <ul
      className="list-disc list-outside pl-5 space-y-2 my-3 text-base text-slate-800 dark:text-slate-200"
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
        {/* Le barème flotte à droite : l'énoncé garde toute la largeur sous la première ligne. */}
        <span className="no-break float-right ms-3 mt-1 text-xs font-semibold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 leading-snug rounded-sm tabular-nums">
          {points}
        </span>
        <div className="min-w-0 [&>p:last-child]:mb-0">{cleanedChildren}</div>
      </li>
    );
  },
};

export default function DsExamViewer({ chapter, scale, minutes, source, frontmatter, subjectTitle }: DsExamViewerProps) {
  const text = (key: string, fallback: string) =>
    typeof frontmatter[key] === "string" || typeof frontmatter[key] === "number"
      ? String(frontmatter[key])
      : fallback;

  return (
    <article className="print-article print-exam min-w-0 bg-white dark:bg-slate-900 rounded-lg border-2 border-slate-300 dark:border-slate-700 shadow-sm p-4 sm:p-8 md:p-12">
      <div className="mb-8 border-2 border-slate-800 dark:border-slate-300">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 border-b border-slate-800 dark:border-slate-300 bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-800 dark:text-slate-200">
          <span>Devoir surveillé – {subjectTitle}</span>
          <span className="flex gap-4">
            <span>Durée : {formatDuration(minutes)}</span>
            <span>Noté sur 20</span>
          </span>
        </div>
        <div className="px-4 py-5 text-center space-y-2">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
            {text("title", "Devoir surveillé")}
          </h2>
          {typeof frontmatter.program === "string" && (
            <p className="text-sm text-slate-700 dark:text-slate-300">Au programme : {frontmatter.program}</p>
          )}
        </div>
        <ul className="border-t border-slate-300 dark:border-slate-600 pl-8 pr-4 py-3 list-disc space-y-0.5 text-xs text-slate-700 dark:text-slate-300">
          {(SUBJECT_RULES[chapter.subjectId] ?? RULES).map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>

      <DsToolbar minutes={minutes} />
      <MDXRemote source={source} components={dsComponents} options={mdxOptions} />
      <ScrollHints />
      <DsGrader {...chapter} scale={scale} subjectTitle={subjectTitle} title={text("title", "Devoir surveillé")} />
    </article>
  );
}
