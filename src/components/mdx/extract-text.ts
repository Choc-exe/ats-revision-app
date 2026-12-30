import React from "react";

/** Texte seul d'un contenu React, sans la mise en forme. */
export function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement(node)) {
    // Une formule est écrite d'un seul bloc (voir formula-lines.ts) : son texte est donné à part.
    const { children, html, text } = node.props as { children?: React.ReactNode; html?: string; text?: string };
    return html && text ? text : extractText(children);
  }
  return "";
}
