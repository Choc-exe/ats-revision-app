import React from "react";
import katex from "katex";
import { frenchSpaces, markIntervals } from "@/lib/text";

interface MathTextProps {
  /** Texte avec formules $...$ ou $$...$$, **gras**, *italique*, `code` et blocs ```code```. */
  text?: string;
  /** Ancien nom de « text », toujours accepté. */
  content?: string;
  className?: string;
  /** Le texte est une formule : elle est centrée, même si les $ ont été oubliés. */
  displayMode?: boolean;
}

function renderFormula(latex: string, display: boolean, key: React.Key) {
  const html = katex.renderToString(markIntervals(latex.trim()), {
    displayMode: display,
    throwOnError: false,
    strict: false,
  });
  return display ? (
    <span key={key} className="math-scroll block my-2" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span key={key} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const TOKENS =
  /(```[\s\S]*?```|\$\$[\s\S]+?\$\$|\$[^$]+?\$|`[^`\n]+?`|\*\*[\s\S]+?\*\*|(?<![\w*])\*[^*\n]+?\*(?![\w*]))/g;

function renderInline(raw: string, prefix: string): React.ReactNode[] {
  return raw.split(TOKENS).map((part, index) => {
    const key = `${prefix}-${index}`;
    if (!part) return null;
    if (part.startsWith("```")) {
      const code = part.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/, "");
      return (
        <code
          key={key}
          className="block my-2 p-3 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[13px] font-normal text-left whitespace-pre overflow-x-auto"
        >
          {code}
        </code>
      );
    }
    if (part.length > 4 && part.startsWith("$$") && part.endsWith("$$")) {
      return renderFormula(part.slice(2, -2), true, key);
    }
    if (part.length > 2 && part.startsWith("$") && part.endsWith("$")) {
      return renderFormula(part.slice(1, -1), false, key);
    }
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={key} className="inline-code font-mono text-[0.9em] bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key} className="font-bold">{renderInline(part.slice(2, -2), key)}</strong>;
    }
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) {
      return <em key={key}>{renderInline(part.slice(1, -1), key)}</em>;
    }
    // Texte ordinaire : un retour à la ligne du fichier reste un retour à la ligne à l'écran.
    const lines = part.split("\n");
    return (
      <React.Fragment key={key}>
        {lines.map((line, i) => (
          <React.Fragment key={i}>
            {i > 0 && <br />}
            {frenchSpaces(line.replace(/^\s*-\s+/, i > 0 ? "• " : "$&"))}
          </React.Fragment>
        ))}
      </React.Fragment>
    );
  });
}

/** Affiche un court texte (question, carte, corrigé) avec ses formules et sa mise en forme. */
export default function MathText({ text, content, className = "", displayMode = false }: MathTextProps) {
  const raw = (text ?? content ?? "").trim();
  if (!raw) return null;

  if (displayMode) {
    const whole = raw.match(/^\$\$?([^$]+)\$\$?$/);
    if (whole) return <span className={className}>{renderFormula(whole[1], true, "f")}</span>;
    if (!raw.includes("$")) {
      return <span className={className}>{renderFormula(raw, true, "f")}</span>;
    }
  }
  return <span className={className}>{renderInline(raw, "t")}</span>;
}
