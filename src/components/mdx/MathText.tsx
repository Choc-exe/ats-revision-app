import React from "react";
import katex from "katex";
import { AFTER_FORMULA, BEFORE_FORMULA, frenchSpaces, markIntervals } from "@/lib/text";
import CodeBlock from "@/components/mdx/CodeBlock";

interface MathTextProps {
  /** Texte avec formules $...$ ou $$...$$, **gras**, *italique*, `code` et blocs ```code```. */
  text?: string;
  /** Ancien nom de « text », toujours accepté. */
  content?: string;
  className?: string;
  /** Le texte est une formule : elle est centrée, même si les $ ont été oubliés. */
  displayMode?: boolean;
}

function renderFormula(latex: string, display: boolean, key: React.Key, glued = false) {
  let html = katex.renderToString(markIntervals(latex.trim()), {
    displayMode: display,
    throwOnError: false,
    strict: false,
    // Une formule venue d'un fichier importé ne peut pas couvrir la page.
    maxSize: 50,
  });
  // Formule collée à une ponctuation : la ligne ne se coupe qu'entre ses morceaux (voir formula-lines.ts).
  if (glued) html = html.replace(/(?<!aria-hidden="true">)<span class="katex-base">/g, '<wbr><span class="katex-base">');
  return display ? (
    <span key={key} className="math-scroll block my-2" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span key={key} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const TOKENS =
  /(```[\s\S]*?```|\$\$[\s\S]+?\$\$|\$[^$]+?\$|`[^`\n]+?`|\*\*[\s\S]+?\*\*|(?<![\w*])\*[^*\n]+?\*(?![\w*]))/g;

function renderInline(raw: string, prefix: string): React.ReactNode[] {
  // Les morceaux de rang pair sont du texte ordinaire, les autres une formule, du gras ou du code.
  const parts = raw.split(TOKENS).map((part, index) => (index % 2 === 0 ? frenchSpaces(part) : part));
  return parts.map((part, index) => {
    const key = `${prefix}-${index}`;
    if (!part) return null;
    if (part.startsWith("```")) {
      const [, language, code] = part.match(/^```([a-z]*)\n?([\s\S]*?)\n?```$/i) ?? [];
      return <CodeBlock key={key} language={language ?? ""} code={code ?? ""} />;
    }
    if (part.length > 4 && part.startsWith("$$") && part.endsWith("$$")) {
      return renderFormula(part.slice(2, -2), true, key);
    }
    if (part.length > 2 && part.startsWith("$") && part.endsWith("$")) {
      // La ponctuation qui touche la formule reste sur la même ligne qu'elle.
      const before = parts[index - 1].match(BEFORE_FORMULA)?.[0] ?? "";
      const after = parts[index + 1].match(AFTER_FORMULA)?.[0] ?? "";
      const formula = renderFormula(part.slice(1, -1), false, key, Boolean(before || after));
      return before || after ? (
        <span key={key} className="glue">
          {before}
          {formula}
          {after}
        </span>
      ) : (
        formula
      );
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
    const isInline = (token: string | undefined) => Boolean(token?.startsWith("$") && !token.startsWith("$$"));
    let text = part;
    if (isInline(parts[index - 1])) text = text.replace(AFTER_FORMULA, "");
    if (isInline(parts[index + 1])) text = text.replace(BEFORE_FORMULA, "");
    const lines = text.split("\n");
    return (
      <React.Fragment key={key}>
        {lines.map((line, i) => (
          <React.Fragment key={i}>
            {i > 0 && <br />}
            {line.replace(/^\s*-\s+/, i > 0 ? "• " : "$&")}
          </React.Fragment>
        ))}
      </React.Fragment>
    );
  });
}

/** Affiche un court texte (question, carte, corrigé) avec ses formules et sa mise en forme. */
function MathText({ text, content, className = "", displayMode = false }: MathTextProps) {
  // Un bloc de code a déjà ses marges : les retours à la ligne qui l'entourent sont en trop.
  const raw = (text ?? content ?? "").trim().replace(/\n*(```[\s\S]*?```)\n*/g, "$1");
  if (!raw) return null;

  if (displayMode && !raw.includes("`")) {
    const whole = raw.match(/^\$\$?([^$]+)\$\$?$/);
    if (whole) return <span className={className}>{renderFormula(whole[1], true, "f")}</span>;
    if (!raw.includes("$")) {
      return <span className={className}>{renderFormula(raw, true, "f")}</span>;
    }
  }
  return <span className={className}>{renderInline(raw, "t")}</span>;
}

/** Les formules ne sont recalculées que si le texte change : un chrono ou une dictée redessine la page sans arrêt. */
export default React.memo(MathText);
