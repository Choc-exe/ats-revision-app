import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { FlashcardItem, QcmBankItem, QcmSource, ReadingContext } from "@/types/pedagogy";
import type { OfficialPaper } from "@/lib/annales-anglais";
import { countOutdated, readParts, type SolvedPaper } from "@/lib/annales-corrigees";
import { ATS_CURRICULUM, getSubjectById } from "@/lib/curriculum";
import { durationMinutes } from "@/lib/ds";
import { isWordPoint } from "@/lib/english";
import { ORALS, type OralExercise, type OralSummary } from "@/lib/kholles";

/**
 * Lecture du dossier content/<matière>/<chapitre>/ :
 *   course.mdx, summary.mdx, exercices.mdx, ds.mdx, flashcards.json, qcm.json
 * Un fichier absent est ignoré. Un fichier illisible arrête la construction du site
 * avec un message clair, pour qu'une erreur ne passe jamais inaperçue.
 */
const CONTENT_ROOT = path.join(process.cwd(), "content");

export type MdxFile = "course" | "summary" | "exercices" | "ds";

export interface MdxContent {
  frontmatter: Record<string, unknown>;
  content: string;
}

function readFile(subjectId: string, chapterId: string, name: string): string | null {
  const file = path.join(CONTENT_ROOT, subjectId, chapterId, name);
  if (!fs.existsSync(file)) return null;
  // Retire le caractère invisible (BOM) que certains éditeurs ajoutent en début de fichier.
  return fs.readFileSync(file, "utf-8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

function readJsonList<T>(subjectId: string, chapterId: string, name: string): T[] {
  const raw = readFile(subjectId, chapterId, name);
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `content/${subjectId}/${chapterId}/${name} est illisible : ${(error as Error).message}`
    );
  }
  if (!Array.isArray(data)) {
    throw new Error(`content/${subjectId}/${chapterId}/${name} doit contenir une liste [...]`);
  }
  return data as T[];
}

/** Met chaque formule $$...$$ seule sur ses lignes, pour qu'elle soit affichée centrée. */
function prepareMdx(mdx: string): string {
  return mdx
    .replace(/^([ \t]*)\$\$(.+?)\$\$[ \t]*$/gm, "\n$1$$$$\n$1$2\n$1$$$$\n")
    .replace(/(<(?:CriticalFormula|WarningBox|DsSolution)[^>]*>)[ \t]*\n?/g, "$1\n\n")
    .replace(/\n?[ \t]*(<\/(?:CriticalFormula|WarningBox|DsSolution)>)/g, "\n\n$1");
}

export function getMdxContent(
  subjectId: string,
  chapterId: string,
  type: MdxFile
): MdxContent | null {
  const raw = readFile(subjectId, chapterId, `${type}.mdx`);
  if (raw === null) return null;
  const { data, content } = matter(raw);
  return { frontmatter: data, content: prepareMdx(content) };
}

export function hasMdx(subjectId: string, chapterId: string, type: MdxFile): boolean {
  return fs.existsSync(path.join(CONTENT_ROOT, subjectId, chapterId, `${type}.mdx`));
}

export function getFlashcardsData(subjectId: string, chapterId: string): FlashcardItem[] {
  return readJsonList<FlashcardItem>(subjectId, chapterId, "flashcards.json");
}

export function getQcmData(subjectId: string, chapterId: string): QcmSource[] {
  const questions = readJsonList<QcmSource>(subjectId, chapterId, "qcm.json");
  for (const question of questions) {
    if (question.options?.[question.correct] === undefined) {
      throw new Error(
        `content/${subjectId}/${chapterId}/qcm.json : la question ${question.id} n'a pas de bonne réponse valable`
      );
    }
  }
  return questions;
}

export function getQcmBank(): QcmBankItem[] {
  return ATS_CURRICULUM.flatMap((subject) =>
    subject.chapters.flatMap((chapter) =>
      getQcmData(subject.id, chapter.id).map((question) => ({
        subjectId: subject.id,
        subjectTitle: subject.shortTitle,
        chapterId: chapter.id,
        chapterTitle: `${chapter.number}. ${chapter.title}`,
        question,
      }))
    )
  );
}

/** Nombre de questions, cartes, exercices et DS par chapitre : affiché tel quel sur l'accueil. */
export function getContentCounts() {
  const chapters = ATS_CURRICULUM.flatMap((subject) =>
    subject.chapters.map((chapter) => ({
      subjectId: subject.id as string,
      chapterId: chapter.id,
      qcm: getQcmData(subject.id, chapter.id).length,
      cards: getFlashcardsData(subject.id, chapter.id).length,
      hasExercises: hasMdx(subject.id, chapter.id, "exercices"),
      hasDs: hasMdx(subject.id, chapter.id, "ds"),
    }))
  );
  return {
    chapters,
    qcm: chapters.reduce((sum, chapter) => sum + chapter.qcm, 0),
    cards: chapters.reduce((sum, chapter) => sum + chapter.cards, 0),
    ds: chapters.filter((chapter) => chapter.hasDs).length,
  };
}

/** Titres ## et ### d'un cours, pour la recherche. */
export function getSections(source: string) {
  const sections: { level: 2 | 3; title: string; text: string }[] = [];
  let inCode = false;
  for (const line of source.split("\n")) {
    if (line.trimStart().startsWith("```")) inCode = !inCode;
    const heading = !inCode && line.match(/^(##|###)\s+(.+?)\s*$/);
    if (heading) {
      sections.push({ level: heading[1].length as 2 | 3, title: heading[2], text: "" });
    } else if (sections.length > 0) {
      sections[sections.length - 1].text += `${line}\n`;
    }
  }
  return sections;
}

interface EnglishExamFile {
  language: QcmSource[];
  articles: { title: string; kind?: ReadingContext["kind"]; text: string; questions: QcmSource[] }[];
}

const READING_TITLES = { cloze: "Texte à trous", words: "Sens des mots", reading: "Compréhension d'article" };

/** Banque du test d'anglais : chapitre de grammaire, puis content/anglais/concours.json. */
export function getEnglishExamBank(): QcmBankItem[] {
  // Le chapitre 02 porte sur la méthode, le 03 sur le vocabulaire de l'industrie, rare dans l'épreuve.
  const chapters = getQcmBank().filter((item) => item.subjectId === "anglais" && item.chapterId.startsWith("01"));
  const file = path.join(CONTENT_ROOT, "anglais", "concours.json");
  if (!fs.existsSync(file)) return chapters;
  const exam = JSON.parse(fs.readFileSync(file, "utf-8")) as EnglishExamFile;
  const subject = { subjectId: "anglais", subjectTitle: "Anglais" };
  const grammar = { ...subject, chapterId: "01-grammaire-structures-concours", chapterTitle: "Grammaire" };
  const words = { ...subject, chapterId: "03-vocabulaire-industrie-transition", chapterTitle: "Vocabulaire et expressions" };
  const reading = { ...subject, chapterId: "02-methodologie-qcm-oral" };
  return [
    ...chapters,
    ...exam.language.map((question) => ({ ...(isWordPoint(question.point) ? words : grammar), question })),
    ...exam.articles.flatMap(({ title, kind = "reading", text, questions }) =>
      questions.map((question, index) => ({
        ...reading,
        chapterTitle: READING_TITLES[kind],
        question: { ...question, context: { title, text, kind, ...(kind === "cloze" ? { blank: index + 1 } : {}) } },
      }))
    ),
  ];
}

/** Vrais sujets d'anglais du concours : content/anglais/annales.json, du plus récent au plus ancien. */
export function getOfficialPapers(): OfficialPaper[] {
  const file = path.join(CONTENT_ROOT, "anglais", "annales.json");
  const papers = JSON.parse(fs.readFileSync(file, "utf-8")) as Record<string, Omit<OfficialPaper, "year">>;
  return Object.entries(papers)
    .map(([year, paper]) => ({ year: Number(year), ...paper }))
    .sort((a, b) => b.year - a.year);
}

/** Vrais sujets corrigés : content/annales/<matière>-<année>.mdx, du plus récent au plus ancien. */
export function getSolvedPapers(): (SolvedPaper & { content: string })[] {
  return fs
    .readdirSync(path.join(CONTENT_ROOT, "annales"))
    .flatMap((file) => {
      const [, subjectId, year] = file.match(/^(.+)-(\d{4})\.mdx$/) ?? [];
      const subject = getSubjectById(subjectId ?? "");
      if (!subject) return [];
      const { data, content } = matter(readFile("annales", "", file) ?? "");
      return {
        subjectId,
        subjectTitle: subject.title,
        year: Number(year),
        title: String(data.title),
        pdf: String(data.pdf),
        report: String(data.report),
        minutes: durationMinutes(String(data.duration)),
        mean: Number(data.mean),
        criteria: data.criteria === true,
        outdated: countOutdated(content),
        parts: readParts(content),
        content: prepareMdx(content),
      };
    })
    .sort((a, b) => b.year - a.year || a.subjectTitle.localeCompare(b.subjectTitle));
}

/** Exercices de khôlle d'une matière : content/kholles/<matière>.json */
export function getOralExercises(subjectId: string): OralExercise[] {
  return readJsonList<Omit<OralExercise, "subjectId">>("kholles", "", `${subjectId}.json`).map((exercise) => ({
    ...exercise,
    subjectId: subjectId as OralExercise["subjectId"],
  }));
}

/** Titre et chapitre de tous les exercices de khôlle : le tirage n'a besoin de rien d'autre. */
export const getOralSummaries = (): OralSummary[] =>
  ORALS.flatMap((oral) =>
    getOralExercises(oral.id).map(({ id, subjectId, chapterId, part, title, questions }) => ({
      id,
      subjectId,
      chapterId,
      part,
      title,
      questions: questions.length,
    }))
  );

/** Un fichier par matière, hors des chapitres : content/<dossier>/<matière>.mdx */
function getSubjectFile(folder: string, subjectId: string): MdxContent | null {
  const raw = readFile(folder, "", `${subjectId}.mdx`);
  if (raw === null) return null;
  const { data, content } = matter(raw);
  return { frontmatter: data, content: prepareMdx(content) };
}

/** Formulaire d'une matière : content/formulaires/<matière>.mdx */
export const getFormulaSheet = (subjectId: string) => getSubjectFile("formulaires", subjectId);

/** Épreuve du concours blanc : content/concours-blanc/<matière>.mdx */
export const getMockPaper = (subjectId: string) => getSubjectFile("concours-blanc", subjectId);
