import React from "react";

const KEYWORDS = new Set(
  "and as assert break continue def elif else False for from if import in is None not or return True while with".split(" "),
);
const BUILTINS = new Set("abs append close float input int len max min open print range round str sum".split(" "));

/** Commentaires, textes, nombres, noms : tout le reste garde la couleur du code. */
const PYTHON = /(#.*$|"[^"]*"|'[^']*'|\b\d+(?:\.\d+)?(?:e-?\d+)?\b|\b[A-Za-z_]\w*\b)/gm;

function pythonColor(token: string): string {
  if (token.startsWith("#")) return "text-slate-400 italic";
  if (/^["']/.test(token)) return "text-amber-300";
  if (/^\d/.test(token)) return "text-emerald-300";
  if (KEYWORDS.has(token)) return "text-violet-300";
  if (BUILTINS.has(token)) return "text-sky-300";
  return "";
}

function PythonLine({ line }: { line: string }) {
  return (
    <>
      {line.split(PYTHON).map((token, index) => {
        const color = index % 2 === 1 ? pythonColor(token) : "";
        return color ? (
          <span key={index} className={color}>
            {token}
          </span>
        ) : (
          token
        );
      })}
    </>
  );
}

/**
 * Programme d'un cours. À l'écran, rien de particulier. Sur papier : mots-clés en gras, commentaires en italique,
 * et saut de page seulement entre deux blocs séparés par une ligne vide.
 */
export function ProgramText({ code }: { code: string }) {
  return code.split(/\n\n(?=[^\n])/).map((chunk, i, chunks) => (
    <span key={i} className="code-chunk">
      {`${chunk}${i < chunks.length - 1 ? "\n\n" : ""}`.split(PYTHON).map((token, j) => {
        const name = j % 2 === 0 ? "" : token.startsWith("#") ? "code-comment" : KEYWORDS.has(token) ? "code-keyword" : "";
        return name ? (
          <span key={j} className={name}>
            {token}
          </span>
        ) : (
          token
        );
      })}
    </span>
  ));
}

/** Console : l'invite de commande est en vert, les erreurs Python en rouge. */
function ConsoleLine({ line }: { line: string }) {
  const prompt = line.match(/^(>>>|\.\.\.|[A-Z]:\\[^>]*>|\$)(\s?)/);
  if (prompt) {
    return (
      <>
        <span className="text-emerald-400">{prompt[0]}</span>
        <span className="font-bold text-white">{line.slice(prompt[0].length)}</span>
      </>
    );
  }
  return <span className={/^\w*(Error|Exception)\b/.test(line) ? "text-red-300" : ""}>{line}</span>;
}

/** Bloc de code d'une question, d'une carte ou d'un corrigé : ```python, ```console ou ``` seul. */
export default function CodeBlock({ code, language }: { code: string; language: string }) {
  const isPython = language === "python";
  const lines = code.split("\n");
  const numbered = isPython && lines.length > 2;
  const title = isPython ? "Python" : language === "console" ? "Console" : null;
  return (
    <span className="block my-3 rounded-xl bg-slate-950 border border-slate-700 overflow-hidden text-left font-normal">
      {title && lines.length > 1 && (
        <span className="block px-3 py-1 text-[0.6875rem] font-semibold text-slate-400 border-b border-slate-800">{title}</span>
      )}
      <code className="block p-3 font-mono text-[0.78125rem] sm:text-[0.84375rem] leading-relaxed text-slate-100 whitespace-pre overflow-x-auto">
        {lines.map((line, index) => (
          <span key={index} className="block min-h-[1.4em]">
            {numbered && (
              <span aria-hidden="true" className="inline-block w-5 mr-3 text-right text-slate-500 select-none">
                {index + 1}
              </span>
            )}
            {isPython ? <PythonLine line={line} /> : <ConsoleLine line={line} />}
          </span>
        ))}
      </code>
    </span>
  );
}
