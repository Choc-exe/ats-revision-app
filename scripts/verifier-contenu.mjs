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
import matter from "gray-matter";
import katex from "katex";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.join(ROOT, "content");
const target = process.argv[2] ? path.resolve(process.argv[2]) : CONTENT;

const CATEGORIES = ["Formule Critique", "Théorème", "Définition", "Méthode", "Piège Classique"];
const DIFFICULTIES = ["Application directe", "Calculatoire", "Intermédiaire", "Type Concours"];
/** L'oral de maths tire un exercice de chaque partie, celui de SII deux exercices de la même. */
const ORAL_PARTS = { mathematiques: ["analyse", "algebre"], sii: ["mecanique", "electrique"], anglais: ["article", "image"] };
const CHAPTER_FILES = ["course.mdx", "summary.mdx", "flashcards.json", "qcm.json", "exercices.mdx", "ds.mdx"];

/** Certains schémas sont dessinés dans le code au lieu d'être un fichier de public/. */
const DRAWN = fs.readFileSync(path.join(ROOT, "src/components/mdx/SchemaPlaceholder.tsx"), "utf-8");

const problems = [];
/** Questions reliées à un vrai sujet, et questions qui existent dans ces sujets. */
const references = [];
let official = new Set();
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

/** Points de langue du test d'anglais, avec leur part dans un vrai sujet : LANGUAGE_POINTS, dans src/lib/english.ts. */
const POINTS = new Map(
  [...fs.readFileSync(path.join(ROOT, "src/lib/english.ts"), "utf-8").matchAll(/^  "?([a-z-]+)"?: \{ label: .+?, share: (\d+) \}/gm)].map(
    ([, point, share]) => [point, Number(share)]
  )
);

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
  if (question.point !== undefined && !POINTS.has(question.point)) report(file, `${where}point de langue inconnu « ${question.point} »`);
  for (const reference of question.official ?? []) references.push([file, `${where}« ${reference} »`, reference]);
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
    if (/[$`]/.test(question.keyFormula)) checkText(file, question.keyFormula, where);
    else checkFormula(file, question.keyFormula, where);
  }
}

/** Textes du test d'anglais : trous numérotés à la suite, et passages soulignés repris dans les questions. */
function checkArticle(file, article) {
  const where = `« ${article.title} », `;
  const questions = article.questions ?? [];
  const blanks = [...article.text.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]));
  const words = [...article.text.matchAll(/__(.+?)__/g)].map((match) => match[1].toLowerCase());
  if (!["cloze", "words", "reading", undefined].includes(article.kind)) report(file, `${where}« kind » inconnu`);
  if (article.kind === "cloze" && blanks.join() !== questions.map((_, index) => index + 1).join()) {
    report(file, `${where}les trous ne correspondent pas aux ${questions.length} questions`);
  }
  if (article.kind !== "cloze" && blanks.length > 0) report(file, `${where}des trous dans un texte qui n'en a pas`);
  for (const word of words) {
    if (!questions.some((question) => question.question.toLowerCase().includes(word))) report(file, `${where}« ${word} » est souligné sans question`);
  }
}

/** Corrigés des vrais sujets : une lettre et une explication par question, jamais le texte du sujet. */
function checkOfficial(file, papers) {
  const counts = new Map([...POINTS.keys()].map((point) => [point, 0]));
  const known = new Set();
  for (const [year, paper] of Object.entries(papers)) {
    if (!paper.pdf?.startsWith("https://www.concoursats.fr/pdfs/ats/annales/")) report(file, `${year}, adresse du sujet à vérifier`);
    if (!(paper.mean > 0 && paper.mean < 20)) report(file, `${year}, moyenne à indiquer`);
    paper.parts.forEach((part, rank) => {
      part.answers.forEach((answer, index) => {
        const where = `${year}, question ${part.from + index}, `;
        known.add(`${year}-${part.from + index}`);
        if (!/^[a-d]{1,2}$/.test(answer.right)) report(file, `${where}réponse « ${answer.right} »`);
        if (!answer.why) report(file, `${where}pas d'explication`);
        if (rank === 0 !== POINTS.has(answer.point)) report(file, `${where}point de langue « ${answer.point} »`);
        if (answer.point) counts.set(answer.point, counts.get(answer.point) + 1);
      });
    });
  }
  for (const [point, share] of POINTS) {
    const average = counts.get(point) / Object.keys(papers).length;
    if (Math.abs(average - share) >= 1) report(file, `${point} : ${average} questions par sujet, et ${share} dans src/lib/english.ts`);
  }
  return known;
}

/** Exercice de khôlle : content/kholles/<matière>.json. */
function checkImage(file, image, where) {
  if (!image) return;
  if (!image.alt) report(file, `${where}une image n'a pas de description (alt)`);
  if (!image.width || !image.height) report(file, `${where}dimensions de l'image à indiquer (width, height)`);
  if (!fs.existsSync(path.join(ROOT, "public", image.src ?? ""))) report(file, `${where}image absente : public${image.src}`);
}

function checkOral(file, exercise) {
  checkId(file, exercise.id);
  const subject = path.basename(file, ".json");
  const where = `${exercise.id}, `;
  // La note de l'élève est rangée sous « kholle/<id> » : même forme que dans src/lib/clean-progress.ts.
  if (!/^[a-z]+(?:-[a-z0-9]+)+$/.test(exercise.id ?? "")) report(file, `${where}identifiant à écrire en minuscules, avec des tirets`);
  if (!fs.existsSync(path.join(CONTENT, subject, exercise.chapterId ?? "?"))) report(file, `${where}chapitre inconnu`);
  if (ORAL_PARTS[subject] && !ORAL_PARTS[subject].includes(exercise.part)) report(file, `${where}« part » : ${ORAL_PARTS[subject].join(" ou ")}`);
  if (!exercise.title) report(file, `${where}pas de titre`);
  checkText(file, exercise.title, where);
  checkText(file, exercise.context, where);
  checkImage(file, exercise.image, where);
  if (!exercise.questions?.length) report(file, `${where}aucune question`);
  for (const question of [...(exercise.questions ?? []), ...(exercise.asks ?? [])]) {
    if (!question.prompt || !question.solution) report(file, `${where}une question ou un corrigé est vide`);
    checkImage(file, question.figure, where);
    for (const text of [question.prompt, question.hint, question.solution]) checkText(file, text, where);
  }
}

function checkCard(file, card) {
  checkId(file, card.id);
  const where = `${card.id}, `;
  if (!CATEGORIES.includes(card.category)) report(file, `${where}catégorie inconnue « ${card.category} »`);
  if (!card.front || !card.back) report(file, `${where}recto ou verso vide`);
  for (const text of [card.front, card.back, card.tip]) checkText(file, text, where);
  if (card.formula) {
    if (/[$`]/.test(card.formula)) checkText(file, card.formula, where);
    else checkFormula(file, card.formula, where);
  }
}

/** Même règle que src/lib/ds.ts : une partie sans points par question compte d'un bloc ; le total est celui annoncé en tête. */
function checkScale(file, mdx) {
  const total = Number(mdx.match(/^points:\s*(\d+)/m)?.[1] ?? 20);
  const subject = mdx.replace(/<DsSolution[\s\S]*?<\/DsSolution>/g, "");
  const number = (text) => Number(text.replace(",", "."));
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const QUESTION = /^\s*(\d+)\.\s+(?:\*\*)?\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)/i;
  const PART = /^##\s+(.+?)\s*\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*$/i;
  const ranks = [];
  const values = [];
  const parts = [];
  for (const line of subject.replace(/```[\s\S]*?```/g, "").split("\n")) {
    const part = line.match(PART);
    if (part) parts.push({ name: part[1], max: number(part[2]), found: 0 });
    const rank = line.match(/^(\d+)\.\s/);
    if (rank) ranks.push(Number(rank[1]));
    // Texte à compléter en anglais : « **(51: to load)** » est aussi une question.
    for (const gap of line.matchAll(/\*\*\((\d+): /g)) ranks.push(Number(gap[1]));
    const question = line.match(QUESTION);
    if (!question) continue;
    values.push(number(question[2]));
    if (parts.length > 0) parts[parts.length - 1].found += number(question[2]);
  }
  const scales = [sum(values), sum(parts.map((p) => p.found || p.max))];
  if (!scales.some((value) => Math.abs(value - total) < 0.01)) {
    report(file, `le barème ne fait pas ${total} (questions ${scales[0]}, parties ${scales[1]})`);
  }
  if (total === 20) return;
  // Vrai devoir : questions numérotées à la suite, parties justes, et une réponse pour chaque question.
  ranks.forEach((rank, index) => {
    if (rank !== index + 1) report(file, `question ${rank} à la place ${index + 1}`);
  });
  for (const { name, max, found } of parts) {
    if (found > 0 && Math.abs(max - found) > 0.01) report(file, `« ${name} » annonce ${max} points et en compte ${found}`);
  }
  const answers = [...mdx.matchAll(/<DsSolution[\s\S]*?<\/DsSolution>/g)].flatMap(([text]) =>
    [...text.replace(/```[\s\S]*?```/g, "").matchAll(/^(\d+)\.\s/gm)].map((match) => Number(match[1]))
  );
  ranks.forEach((rank) => {
    if (answers.filter((value) => value === rank).length !== 1) report(file, `la question ${rank} n'a pas une réponse et une seule`);
  });
}

/** Concours blanc : « revoir: », en tête du fichier, relie chaque question à un chapitre qui existe. */
function checkReview(file, mdx) {
  const { data, content } = matter(mdx);
  const subject = content.replace(/<DsSolution[\s\S]*?<\/DsSolution>/g, "");
  const ranks = [...subject.matchAll(/^(\d+)\.\s+\*\*\([\d,]+ pts?\)/gm)].map((match) => Number(match[1]));
  const parts = [...subject.matchAll(/^##\s+(Partie [IVX]+) /gm)].map((match) => match[1]);
  const waiting = new Set(ranks.length > 0 ? ranks : parts);
  for (const [chapter, value] of Object.entries(data.revoir ?? {})) {
    if (!/^[a-z-]+\/\d\d-[a-z0-9-]+$/.test(chapter) || !fs.existsSync(path.join(CONTENT, chapter))) {
      report(file, `« revoir » : chapitre inconnu ${chapter}`);
    }
    for (const text of String(value).split(",").map((item) => item.trim())) {
      const range = text.match(/^(\d+)(?:-(\d+))?$/);
      const found = range ? ranks.filter((rank) => rank >= Number(range[1]) && rank <= Number(range[2] ?? range[1])) : parts.filter((part) => part === text);
      if (found.length === 0) report(file, `« revoir » : ${text} ne désigne aucune question`);
      found.forEach((item) => waiting.delete(item));
    }
  }
  if (waiting.size > 0) report(file, `« revoir » : pas de chapitre pour ${[...waiting].join(", ")}`);
}

/** Comme slugify (src/lib/text.ts), pour vérifier les liens vers une section d'un cours. */
const slug = (title) =>
  title
    .replace(/\$+/g, " ")
    .replace(/[*_`#]/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .toLowerCase()
    .replace(/\\[a-z]+/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** Vrai sujet corrigé : content/annales/<matière>-<année>.mdx. */
function checkSolved(file, mdx) {
  const { data, content } = matter(mdx);
  for (const key of ["pdf", "report"]) {
    if (!String(data[key]).startsWith("https://www.concoursats.fr/pdfs/ats/annales/")) report(file, `${key} : adresse à vérifier`);
  }
  if (!data.title || !/^\dh$/.test(data.duration) || !(data.mean > 0 && data.mean < 20)) report(file, "titre, durée ou moyenne à indiquer");
  for (const tag of ["Partie", "Question", "Jury"]) {
    const [opened, closed] = [new RegExp(`<${tag}[ >]`, "g"), new RegExp(`</${tag}>`, "g")].map((pattern) => content.match(pattern)?.length ?? 0);
    if (opened !== closed) report(file, `<${tag}> ouvert ${opened} fois et fermé ${closed} fois`);
  }
  let last = 1;
  let group = null;
  let previous = "0";
  [...content.matchAll(/<(Partie|Question) ([^>]*)>/g)].forEach(([, tag, attributes]) => {
    if (tag === "Partie") {
      // Dans un nouvel exercice (groupe), les numéros repartent à 1.
      const next = attributes.match(/groupe="([^"]+)"/)?.[1] ?? "";
      if (next !== group) previous = "0";
      group = next;
      return;
    }
    const [, n, page, , key, value] = attributes.match(/^n="(\d+[a-z]?)" page="(\d+)" titre="([^"]+)" (cours|hors)="([^"]+)"$/) ?? [];
    const [rank, letter] = [parseInt(previous, 10), previous.replace(/\d+/, "")];
    const expected = [`${rank + 1}`, `${rank + 1}a`, ...(letter ? [`${rank}${String.fromCharCode(letter.charCodeAt(0) + 1)}`] : [])];
    if (!expected.includes(n)) return report(file, `question ${n ?? "illisible"} après la question ${previous} ${group}`);
    previous = n;
    if (Number(page) < last) report(file, `question ${n} : page ${page} après la page ${last}`);
    last = Number(page);
    // Question sortie du programme : une phrase remplace la section du cours.
    if (key === "hors") return value.endsWith(".") || report(file, `question ${n} : hors="…" est une phrase, avec un point`);
    const [chapter, section] = value.split("#");
    const lesson = path.join(CONTENT, chapter, "course.mdx");
    if (!fs.existsSync(lesson)) return report(file, `question ${n} : cours inconnu ${chapter}`);
    const titles = [...fs.readFileSync(lesson, "utf-8").matchAll(/^#{2,3}\s+(.+?)\s*$/gm)].map((match) => slug(match[1]));
    if (!titles.includes(section)) report(file, `question ${n} : section inconnue ${value}`);
  });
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
  const mock = path.basename(path.dirname(file)) === "concours-blanc";
  if (mock || path.basename(file) === "ds.mdx") checkScale(file, mdx);
  if (mock) checkReview(file, mdx);
  if (path.basename(path.dirname(file)) === "annales") checkSolved(file, mdx);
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
    exam?.language.filter((question) => !question.point).forEach((question) => report(file, `${question.id}, pas de point de langue (point)`));
    exam?.articles.forEach((article) => checkArticle(file, article));
  } else if (entry.name === "annales.json") {
    const papers = readJson(file);
    if (papers) official = checkOfficial(file, papers);
  } else if (parts[0] === "kholles") {
    readJson(file)?.forEach((exercise) => checkOral(file, exercise));
  }
}

for (const [file, where, reference] of references) {
  if (!official.has(reference)) report(file, `${where} n'est pas une question d'un vrai sujet`);
}

if (problems.length > 0) {
  console.error(`${problems.length} problème${problems.length > 1 ? "s" : ""} dans le contenu :\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("Contenu : aucun problème de forme.");
