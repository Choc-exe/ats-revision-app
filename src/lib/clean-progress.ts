import { getSubjectById } from "@/lib/curriculum";
import type { ChapterResult, DsRecord, MistakeRecord, SessionRecord, SrsCardRecord } from "@/lib/srs-storage";
import type { QcmDifficulty, QcmSource } from "@/types/pedagogy";

/**
 * Contrôle d'une progression reçue, par un fichier importé ou depuis le compte.
 * Un fichier peut venir de quelqu'un d'autre et avoir été modifié : un lien vers un faux site, une image espion,
 * un contenu qui bloque la page. Seules les valeurs attendues sont recopiées, tout le reste est ignoré.
 */
const DAY = 24 * 60 * 60 * 1000;
/** « qcm-math-01-12 », « fc-ang-02-03 », « mathematiques/01-nombres-complexes ». */
const ID = /^[a-z]+(?:[-/][a-z0-9]+)+$/;
const CHAPTER = /^\d{2}(?:-[a-z0-9]+)+$/;
const READING_KINDS = ["cloze", "words", "reading"] as const;
const IMAGE = /^\/images\/[a-z0-9/_-]+\.(?:svg|png|jpe?g|webp)$/i;

const fields = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const text = (value: unknown, max = 3000): string | undefined => (typeof value === "string" ? value.slice(0, max) : undefined);

const number = (value: unknown, min: number, max: number): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined;

/** Une date trop loin dans le futur rendrait une erreur impossible à retirer. */
const past = (value: unknown) => number(value, 0, Date.now() + DAY);

const texts = (value: unknown, max: number): string[] =>
  Array.isArray(value) ? value.slice(0, max).flatMap((item) => text(item) ?? []) : [];

/** Garde les entrées dont l'identifiant et le contenu sont valables. */
function records<T>(value: unknown, clean: (item: unknown, id: string) => T | undefined, pattern = ID): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [id, item] of Object.entries(fields(value)).slice(0, 10_000)) {
    const cleaned = id.length <= 100 && pattern.test(id) ? clean(item, id) : undefined;
    if (cleaned !== undefined) result[id] = cleaned;
  }
  return result;
}

function cleanCard(value: unknown, cardId: string): SrsCardRecord | undefined {
  const card = fields(value);
  const dueTimestamp = number(card.dueTimestamp, 0, Date.now() + 61 * DAY);
  if (dueTimestamp === undefined) return undefined;
  return {
    cardId,
    subjectId: text(card.subjectId, 50) ?? "",
    chapterId: text(card.chapterId, 100) ?? "",
    intervalDays: number(card.intervalDays, 0, 60) ?? 0,
    dueTimestamp,
    reviews: number(card.reviews, 0, 100_000) ?? 0,
    lastRating: card.lastRating === "good" || card.lastRating === "easy" ? card.lastRating : "again",
  };
}

/** Question gardée avec une erreur. Si elle n'est pas valable, le site reprend sa propre version. */
function cleanQuestion(value: unknown, id: string): QcmSource | undefined {
  const source = fields(value);
  const question = text(source.question);
  const options = texts(source.options, 6);
  const correct = number(source.correct, 0, options.length - 1);
  if (!question || options.length < 2 || !Number.isInteger(correct)) return undefined;

  const image = fields(source.image);
  if (source.image && !IMAGE.test(text(image.src, 200) ?? "")) return undefined;
  const context = fields(source.context);
  return {
    id,
    difficulty: (text(source.difficulty, 50) ?? "") as QcmDifficulty,
    point: text(source.point, 30),
    question,
    options,
    correct: correct!,
    steps: texts(source.steps, 20),
    keyFormula: text(source.keyFormula),
    trap: text(source.trap),
    image: source.image
      ? {
          src: image.src as string,
          alt: text(image.alt) ?? "",
          width: number(image.width, 1, 4000) ?? 640,
          height: number(image.height, 1, 4000) ?? 400,
        }
      : undefined,
    context: source.context
      ? {
          title: text(context.title, 300) ?? "",
          text: text(context.text, 10_000) ?? "",
          kind: READING_KINDS.find((kind) => kind === context.kind),
          blank: number(context.blank, 1, 100),
        }
      : undefined,
    official: source.official ? texts(source.official, 20).filter((item) => /^\d{4}-\d{1,3}$/.test(item)) : undefined,
  };
}

function cleanMistake(value: unknown, questionId: string): MistakeRecord | undefined {
  const mistake = fields(value);
  const questionText = text(mistake.questionText);
  const lastFailedAt = past(mistake.lastFailedAt);
  const subject = getSubjectById(text(mistake.subjectId) ?? "");
  const chapterId = text(mistake.chapterId, 100) ?? "";
  // La matière et le chapitre servent d'adresse au lien « Revoir la fiche ».
  if (!questionText || lastFailedAt === undefined || !subject || !CHAPTER.test(chapterId)) return undefined;
  return {
    questionId,
    subjectId: subject.id,
    subjectTitle: subject.shortTitle,
    chapterId,
    chapterTitle: text(mistake.chapterTitle, 200) ?? "",
    questionText,
    correctAnswerText: text(mistake.correctAnswerText) ?? "",
    keyFormula: text(mistake.keyFormula),
    wrongCount: number(mistake.wrongCount, 1, 9999) ?? 1,
    lastFailedAt,
    question: cleanQuestion(mistake.question, questionId),
    successes: number(mistake.successes, 0, 10) ?? 0,
  };
}

function cleanResult(value: unknown): ChapterResult | undefined {
  const result = fields(value);
  const last = number(result.last, 0, 1);
  const date = past(result.date);
  return last === undefined || date === undefined ? undefined : { best: number(result.best, 0, 1) ?? last, last, date };
}

function cleanDs(value: unknown): DsRecord | undefined {
  const ds = fields(value);
  const score = number(ds.score, 0, 20);
  const date = past(ds.date);
  if (score === undefined || date === undefined) return undefined;
  return { score, max: 20, date, missed: texts(ds.missed, 60) };
}

function cleanSession(value: unknown): SessionRecord | undefined {
  const session = fields(value);
  const date = past(session.date);
  if (date === undefined) return undefined;
  const count = (item: unknown) => number(item, 0, 10_000) ?? 0;
  return {
    date,
    minutes: count(session.minutes),
    right: count(session.right),
    questions: count(session.questions),
    cards: count(session.cards),
  };
}

/** Le profil a son propre contrôle : `cleanProfile`. */
export function cleanProgress(data: Record<string, unknown>) {
  return {
    cards: records(data.cards, cleanCard),
    mistakes: records(data.mistakes, cleanMistake),
    results: records(data.results, cleanResult),
    ds: records(data.ds, cleanDs),
    sessions: records(data.sessions, cleanSession, /^\d+$/),
    levels: records(data.levels, (level) => number(level, 0, 100), /^20\d{2}-[01]\d-[0-3]\d$/),
    // « english » : ancien nom de « seen ».
    seen: records(data.seen ?? data.english, past),
    later: records(data.later, past),
    cleared: records(data.cleared, past),
  };
}
