"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, Pencil, Play, RotateCcw, Square, Terminal } from "lucide-react";
import { ProgramText } from "./CodeBlock";

interface Result {
  output: string;
  hasError: boolean;
  timeMs: number;
  figures: string[];
}

/** Nombre de lignes à partir duquel un programme imprimé peut continuer sur la page suivante. */
const LONG_PROGRAM = 24;

/** Programme Python modifiable et exécutable dans la page. */
export default function PythonSandbox({ initialCode }: { initialCode: string }) {
  const original = initialCode.replace(/\n$/, "");
  const [code, setCode] = useState(original);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const worker = useRef<Worker | null>(null);

  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
    setStatus(null);
  };
  useEffect(() => () => worker.current?.terminate(), []);

  const run = () => {
    setResult(null);
    setStatus("Démarrage de Python (quelques secondes la première fois)…");
    if (!worker.current) worker.current = new Worker("/python-worker.js");
    worker.current.onmessage = ({ data }) => {
      // Le programme peut envoyer lui-même un message : on n'affiche que du texte et des images PNG.
      if (data?.type === "status") return setStatus(String(data.text));
      setStatus(null);
      setResult({
        output: String(data?.output ?? ""),
        hasError: Boolean(data?.hasError),
        timeMs: Number(data?.timeMs) || 0,
        figures: Array.isArray(data?.figures) ? data.figures.map(String) : [],
      });
    };
    worker.current.onerror = () => {
      stop();
      setResult({ output: "Python n'a pas pu démarrer.", hasError: true, timeMs: 0, figures: [] });
    };
    worker.current.postMessage({ code });
  };

  const button =
    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer";

  return (
    <div className="my-6 min-w-0 rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
      <div className="no-print flex flex-wrap items-center gap-1 px-2 py-1.5 bg-slate-800 border-b border-slate-700">
        {status ? (
          <button type="button" onClick={stop} className={`${button} bg-red-600 hover:bg-red-700 text-white`}>
            <Square className="w-3.5 h-3.5" /> Arrêter
          </button>
        ) : (
          <button type="button" onClick={run} className={`${button} bg-emerald-700 hover:bg-emerald-800 text-white`}>
            <Play className="w-3.5 h-3.5" /> Exécuter
          </button>
        )}
        <button type="button" onClick={() => setIsEditing(!isEditing)} className={button}>
          <Pencil className="w-3.5 h-3.5" /> {isEditing ? "Terminer" : "Modifier"}
        </button>
        {code !== original && (
          <button
            type="button"
            onClick={() => {
              setCode(original);
              setResult(null);
            }}
            className={button}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Code d&apos;origine
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // Copie refusée par le navigateur.
            }
          }}
          className={`${button} ml-auto`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copié" : "Copier"}
        </button>
      </div>

      {isEditing ? (
        <textarea
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            event.preventDefault();
            const { selectionStart, selectionEnd } = event.currentTarget;
            const target = event.currentTarget;
            setCode(`${code.slice(0, selectionStart)}    ${code.slice(selectionEnd)}`);
            requestAnimationFrame(() => target.setSelectionRange(selectionStart + 4, selectionStart + 4));
          }}
          spellCheck={false}
          autoCapitalize="off"
          rows={Math.min(24, code.split("\n").length + 1)}
          aria-label="Programme Python"
          className="block w-full p-4 bg-slate-950 text-emerald-300 font-mono text-base sm:text-sm leading-relaxed whitespace-pre overflow-x-auto resize-y"
        />
      ) : (
        <pre
          className={`${code.split("\n").length >= LONG_PROGRAM ? "print-split " : ""}p-4 overflow-x-auto text-emerald-300 font-mono text-[0.8125rem] sm:text-sm leading-relaxed`}
        >
          <code>
            <ProgramText code={code} />
          </code>
        </pre>
      )}

      {(status || result) && (
        <div className="no-print border-t border-slate-700 bg-slate-950 p-4 space-y-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            {status ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Terminal className="w-3.5 h-3.5" />}
            {status ?? (result!.hasError ? "Erreur" : `Résultat (${Math.round(result!.timeMs)} ms)`)}
          </p>
          {result && (
            <pre
              className={`font-mono text-[0.8125rem] whitespace-pre-wrap break-words ${
                result.hasError ? "text-red-300" : "text-slate-100"
              }`}
            >
              {result.output || (result.figures.length ? "" : "Le programme n'affiche rien.")}
            </pre>
          )}
          {result?.figures.map((figure, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={index}
              src={`data:image/png;base64,${figure}`}
              alt={`Figure ${index + 1} tracée par le programme`}
              className="max-w-full rounded-lg bg-white"
            />
          ))}
        </div>
      )}
    </div>
  );
}
