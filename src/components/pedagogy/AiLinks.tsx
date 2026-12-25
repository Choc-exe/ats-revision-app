"use client";

import React, { useRef, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

const ASSISTANTS = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/new" },
  { name: "Gemini", href: "https://gemini.google.com/app" },
  { name: "Mistral", href: "https://chat.mistral.ai/chat" },
];

/** Copie un message préparé, puis ouvre l'IA choisie : il reste à coller. */
export default function AiLinks({ prompt, disabled = false }: { prompt: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [shown, setShown] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const copy = () => {
    navigator.clipboard
      .writeText(prompt)
      .then(() => setState("copied"))
      .catch(() => {
        // Presse-papiers bloqué : on affiche le texte, prêt à être copié à la main.
        setState("failed");
        setShown(true);
        setTimeout(() => area.current?.select(), 50);
      });
  };

  const button =
    "inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-bold border transition-colors";
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {ASSISTANTS.map(({ name, href }) => (
          <a
            key={name}
            href={disabled ? undefined : href}
            aria-disabled={disabled}
            target="_blank"
            rel="noreferrer"
            onClick={disabled ? undefined : copy}
            className={`${button} border-blue-600 bg-blue-600 text-white ${disabled ? "opacity-50" : "hover:bg-blue-700"}`}
          >
            {name} <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ))}
        <button
          type="button"
          onClick={copy}
          disabled={disabled}
          className={`${button} border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 disabled:opacity-50 cursor-pointer`}
        >
          {state === "copied" ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          Copier
        </button>
      </div>
      <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
        {state === "copied"
          ? "Message copié. Colle-le dans la conversation, puis envoie."
          : state === "failed"
            ? "Copie bloquée par le navigateur : copie le texte ci-dessous."
            : "Choisis ton IA : le message est copié et le site s'ouvre. Il reste à coller."}{" "}
        <button type="button" onClick={() => setShown(!shown)} className="font-semibold underline cursor-pointer">
          {shown ? "Cacher le message" : "Voir le message"}
        </button>
      </p>
      {shown && (
        <textarea
          ref={area}
          readOnly
          value={prompt}
          rows={8}
          aria-label="Message préparé"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-base sm:text-xs font-mono text-slate-800 dark:text-slate-200"
        />
      )}
    </div>
  );
}
