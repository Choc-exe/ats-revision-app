/**
 * Après `next build` : écrit dans chaque page la liste des scripts qu'elle a le droit d'exécuter.
 * Chaque script intégré à la page y figure par son empreinte. Un script ajouté par une faille n'y figure pas :
 * le navigateur ne l'exécute pas. Les autres règles sont dans next.config.ts.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PAGES = path.join(path.dirname(fileURLToPath(import.meta.url)), "../.next/server/app");
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const hashOf = (code) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`;

const files = readdirSync(PAGES, { recursive: true }).filter((name) => name.endsWith(".html"));
for (const name of files) {
  const file = path.join(PAGES, name);
  const html = readFileSync(file, "utf8");
  if (html.split("<head>").length !== 2) throw new Error(`${name} : balise <head> introuvable`);
  const hashes = new Set([...html.matchAll(INLINE_SCRIPT)].map(([, code]) => hashOf(code)));
  const rule = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${[...hashes].join(" ")}"/>`;
  writeFileSync(file, html.replace("<head>", () => `<head>${rule}`));
}
if (files.length === 0) throw new Error("Aucune page construite : lancer d'abord next build.");
console.log(`${files.length} pages protégées contre les scripts ajoutés.`);
