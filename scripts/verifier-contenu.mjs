/**
 * Vérifie les fichiers de content/ : format, identifiants, bonnes réponses, barèmes, formules, images.
 *
 *   node scripts/verifier-contenu.mjs                     tout le contenu
 *   node scripts/verifier-contenu.mjs content/sii/...     seulement ce fichier ou ce dossier
 *
 * Le script contrôle la forme. Il ne dit pas si un cours ou un calcul est juste.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import katex from "katex";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.join(ROOT, "content");
const target = process.argv[2] ? path.resolve(process.argv[2]) : CONTENT;

const CATEGORIES = ["Formule Critique", "Théorème", "Définition", "Méthode", "Piège Classique"];
const DIFFICULTIES = ["Application directe", "Calculatoire", "Intermédiaire", "Type Concours"];
const CHAPTER_FILES = ["course.mdx", "summary.mdx", "flashcards.json", "qcm.json", "exercices.mdx", "ds.mdx"];

/** Certains schémas sont dessinés dans le code au lieu d'être un fichier de public/. */
const DRAWN = fs.readFileSync(path.join(ROOT, "src/components/mdx/SchemaPlaceholder.tsx"), "utf-8");

const problems = [];
const ids = new Map();
const relative = (file) => path.relative(ROOT, file).replaceAll("\\", "/");
const inTarget = (file) => file === target || file.startsWith(target + path.sep);
const report = (file, message) => {
  if (inTarget(file)) problems.push(`${relative(file)} : ${message}`);
};

function checkFormula(file, latex, where) {
  try {
    katex.renderToString(latex.trim(), { strict: false, throwOnError: true });
  } catch (error) {
    report(file, `${where}formule illisible « ${latex.trim().slice(0, 80)} » (${String(error.message).slice(0, 120)})`);
  }
}

/** Contrôle les formules $...$ et $$...$$ d'un texte, hors blocs de code. */
function checkText(file, text, where = "") {
  if (typeof text !== "string") return;
  let rest = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "").replaceAll("\\$", "");
  rest = rest.replace(/\$\$([\s\S]+?)\$\$/g, (_, latex) => (checkFormula(file, latex, where), ""));
  rest = rest.replace(/\$([^$]+?)\$/g, (_, latex) => (checkFormula(file, latex, where), ""));
  if (rest.includes("$")) report(file, `${where}un signe $ n'est pas refermé`);
}

function checkId(file, id) {
  if (typeof id !== "string" || !id) return report(file, "un élément n'a pas d'identifiant (id)");
  if (ids.has(id)) report(file, `identifiant ${id} déjà utilisé dans ${relative(ids.get(id))}`);
  ids.set(id, file);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8").replace(/^\uFEFF/, ""));
  } catch (error) {
    report(file, `JSON illisible (${error.message})`);
    return null;
  }
}

function checkQuestion(file, question) {
  checkId(file, question.id);
  const where = `${question.id}, `;
  const options = question.options ?? [];
  if (options.length < 3) report(file, `${where}moins de 3 choix`);
  if (new Set(options).size !== options.length) report(file, `${where}deux choix identiques`);
  if (options[question.correct] === undefined) report(file, `${where}« correct » ne désigne aucun choix`);
  if (!DIFFICULTIES.includes(question.difficulty)) report(file, `${where}difficulté inconnue « ${question.difficulty} »`);
  if (!question.steps?.length) report(file, `${where}pas de corrigé (steps)`);
  const explanation = [...(question.steps ?? []), question.trap ?? ""];
  for (const [, letter] of explanation.join(" ").matchAll(/\[\[([A-F])\]\]/g)) {
    if (options["ABCDEF".indexOf(letter)] === undefined) report(file, `${where}le corrigé cite [[${letter}]], qui n'existe pas`);
  }
  for (const text of [question.question, ...options, ...explanation]) checkText(file, text, where);
  if (question.image) {
    if (!question.image.alt) report(file, `${where}l'image n'a pas de description (alt)`);
    if (!fs.existsSync(path.join(ROOT, "public", question.image.src ?? ""))) report(file, `${where}image absente : public${question.image.src}`);
  }
  if (question.keyFormula) {
    if (question.keyFormula.includes("$")) checkText(file, question.keyFormula, where);
    else checkFormula(file, question.keyFormula, where);
  }
}

function checkCard(file, card) {
  checkId(file, card.id);
  const where = `${card.id}, `;
  if (!CATEGORIES.includes(card.category)) report(file, `${where}catégorie inconnue « ${card.category} »`);
  if (!card.front || !card.back) report(file, `${where}recto ou verso vide`);
  for (const text of [card.front, card.back, card.tip]) checkText(file, text, where);
  if (card.formula) {
    if (card.formula.includes("$")) checkText(file, card.formula, where);
    else checkFormula(file, card.formula, where);
  }
}

/** Le total des questions, ou à défaut celui des parties, doit faire 20 (même règle que src/lib/ds.ts). */
function checkScale(file, mdx) {
  const subject = mdx.replace(/<DsSolution[\s\S]*?<\/DsSolution>/g, "");
  const sum = (pattern) =>
    [...subject.matchAll(pattern)].reduce((total, match) => total + Number(match[1].replace(",", ".")), 0);
  const questions = sum(/^\s*\d+\.\s+(?:\*\*)?\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)/gim);
  const parts = sum(/^##\s+.+?\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*$/gim);
  if (![questions, parts].some((total) => Math.abs(total - 20) < 0.01)) {
    report(file, `le barème ne fait pas 20 (questions ${questions}, parties ${parts})`);
  }
}

function checkMdx(file) {
  const mdx = fs.readFileSync(file, "utf-8").replaceAll("\r\n", "\n");
  checkText(file, mdx);
  for (const tag of ["CriticalFormula", "WarningBox", "DsSolution"]) {
    const opened = mdx.match(new RegExp(`<${tag}[ >]`, "g"))?.length ?? 0;
    const closed = mdx.match(new RegExp(`</${tag}>`, "g"))?.length ?? 0;
    if (opened !== closed) report(file, `<${tag}> ouvert ${opened} fois et fermé ${closed} fois`);
  }
  for (const [image] of mdx.matchAll(/\/images\/[\w\-/.]+\.(?:svg|png|jpe?g|webp)/g)) {
    if (!DRAWN.includes(`"${image}"`) && !fs.existsSync(path.join(ROOT, "public", image))) report(file, `image absente : public${image}`);
  }
  if (path.basename(file) === "ds.mdx") checkScale(file, mdx);
}

if (!fs.existsSync(target)) {
  console.error(`Introuvable : ${process.argv[2]}`);
  process.exit(1);
}

// Tout est lu, même pour une seule cible : un identifiant peut être en double dans un autre chapitre.
const curriculum = fs.readFileSync(path.join(ROOT, "src/lib/curriculum.ts"), "utf-8");
for (const entry of fs.readdirSync(CONTENT, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath ?? entry.path, entry.name);
  const parts = path.relative(CONTENT, file).split(path.sep);
  if (entry.isDirectory()) {
    if (parts.length !== 2) continue;
    if (!curriculum.includes(`"${parts[1]}"`)) report(file, "chapitre absent de src/lib/curriculum.ts");
    for (const name of CHAPTER_FILES) {
      if (!fs.existsSync(path.join(file, name))) report(file, `il manque ${name}`);
    }
  } else if (entry.name.endsWith(".mdx")) {
    if (inTarget(file)) checkMdx(file);
  } else if (entry.name === "flashcards.json") {
    readJson(file)?.forEach((card) => checkCard(file, card));
  } else if (entry.name === "qcm.json") {
    readJson(file)?.forEach((question) => checkQuestion(file, question));
  } else if (entry.name === "concours.json") {
    const exam = readJson(file);
    [...(exam?.language ?? []), ...(exam?.articles ?? []).flatMap((a) => a.questions)].forEach((q) => checkQuestion(file, q));
  } else if (entry.name === "kholles.json") {
    for (const kholle of readJson(file) ?? []) {
      checkId(file, kholle.id);
      if (!fs.existsSync(path.join(CONTENT, kholle.subjectId, kholle.chapterId))) report(file, `${kholle.id}, chapitre inconnu`);
      for (const question of kholle.exercises.flatMap((e) => e.questions)) {
        checkText(file, question.prompt, `${kholle.id}, `);
        checkText(file, question.solution, `${kholle.id}, `);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} problème${problems.length > 1 ? "s" : ""} dans le contenu :\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("Contenu : aucun problème de forme.");
