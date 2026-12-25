import type { QcmBankItem, QcmSource } from "@/types/pedagogy";

/** Toute la progression est gardée dans le navigateur (localStorage), sous ces clés. */
const SRS_KEY = "ats-major-srs-v1";
const MISTAKES_KEY = "ats-major-mistakes-v1";
const RESULTS_KEY = "ats-results-v1";

const DAY = 24 * 60 * 60 * 1000;
/** Une carte revue à 5 jours ou plus est considérée comme sue. */
export const MASTERED_INTERVAL = 5;
/** Une erreur sort du carnet après ce nombre de bonnes réponses de suite. */
export const SUCCESSES_TO_CLEAR = 2;

export type SrsRating = "again" | "good" | "easy";

export interface SrsCardRecord {
  cardId: string;
  subjectId: string;
  chapterId: string;
  intervalDays: number;
  dueTimestamp: number;
  reviews: number;
  lastRating: SrsRating;
}

export interface MistakeRecord {
  questionId: string;
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  questionText: string;
  correctAnswerText: string;
  keyFormula?: string;
  wrongCount: number;
  lastFailedAt: number;
  /** Question complète, pour pouvoir la refaire (absente des erreurs enregistrées avant 2027). */
  question?: QcmSource;
  successes?: number;
}

export interface ChapterResult {
  best: number;
  last: number;
  date: number;
}

function read<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou bloqué : le site continue de fonctionner sans enregistrer.
  }
}

// ---------------------------------------------------------------- Cartes

export const getSrsRecords = () => read<SrsCardRecord>(SRS_KEY);

export function rateFlashcardSrs(params: {
  cardId: string;
  subjectId: string;
  chapterId: string;
  rating: SrsRating;
}): SrsCardRecord {
  const records = getSrsRecords();
  const existing = records[params.cardId];
  const previous = existing?.intervalDays ?? 0;

  let intervalDays = 0; // « À revoir » : la carte revient le jour même.
  if (params.rating === "good") intervalDays = previous <= 0 ? 2 : Math.min(30, previous * 2);
  if (params.rating === "easy") intervalDays = previous <= 0 ? 5 : Math.min(60, previous * 3);

  const updated: SrsCardRecord = {
    cardId: params.cardId,
    subjectId: params.subjectId,
    chapterId: params.chapterId,
    intervalDays,
    dueTimestamp: Date.now() + intervalDays * DAY,
    reviews: (existing?.reviews ?? 0) + 1,
    lastRating: params.rating,
  };
  records[params.cardId] = updated;
  write(SRS_KEY, records);
  return updated;
}

export function isDue(record: SrsCardRecord | undefined, now = Date.now()): boolean {
  return !record || record.dueTimestamp <= now;
}

// ---------------------------------------------------------------- Carnet d'erreurs

export const getMistakesBook = () => read<MistakeRecord>(MISTAKES_KEY);

export function recordQcmMistake(item: QcmBankItem) {
  const book = getMistakesBook();
  const { question } = item;
  book[question.id] = {
    questionId: question.id,
    subjectId: item.subjectId,
    subjectTitle: item.subjectTitle,
    chapterId: item.chapterId,
    chapterTitle: item.chapterTitle,
    questionText: question.question,
    correctAnswerText: question.options[question.correct],
    keyFormula: question.keyFormula,
    question,
    wrongCount: (book[question.id]?.wrongCount ?? 0) + 1,
    lastFailedAt: Date.now(),
    successes: 0,
  };
  write(MISTAKES_KEY, book);
}

/** Bonne réponse à une question du carnet : elle en sort après deux réussites de suite. */
export function recordQcmSuccess(questionId: string): "removed" | "kept" | "absent" {
  const book = getMistakesBook();
  const entry = book[questionId];
  if (!entry) return "absent";
  entry.successes = (entry.successes ?? 0) + 1;
  const removed = entry.successes >= SUCCESSES_TO_CLEAR;
  if (removed) delete book[questionId];
  write(MISTAKES_KEY, book);
  return removed ? "removed" : "kept";
}

export function removeMistake(questionId: string) {
  const book = getMistakesBook();
  delete book[questionId];
  write(MISTAKES_KEY, book);
}

// ---------------------------------------------------------------- Résultats par chapitre

export const chapterKey = (subjectId: string, chapterId: string) => `${subjectId}/${chapterId}`;
export const getChapterResults = () => read<ChapterResult>(RESULTS_KEY);

/** Enregistre un score de QCM entre 0 et 1. */
export function saveChapterResult(subjectId: string, chapterId: string, score: number) {
  const results = getChapterResults();
  const key = chapterKey(subjectId, chapterId);
  results[key] = { best: Math.max(score, results[key]?.best ?? 0), last: score, date: Date.now() };
  write(RESULTS_KEY, results);
}

/** Niveau d'un chapitre de 0 à 100 : moitié cartes sues, moitié dernier score de QCM. */
export function chapterLevel(
  subjectId: string,
  chapterId: string,
  cardCount: number,
  records: Record<string, SrsCardRecord>,
  results: Record<string, ChapterResult>
): number {
  const known = Object.values(records).filter(
    (r) => r.subjectId === subjectId && r.chapterId === chapterId && r.intervalDays >= MASTERED_INTERVAL
  ).length;
  const cards = cardCount > 0 ? Math.min(1, known / cardCount) : 0;
  const qcm = results[chapterKey(subjectId, chapterId)]?.last ?? 0;
  return Math.round(50 * cards + 50 * qcm);
}

// ---------------------------------------------------------------- Sauvegarde dans un fichier

export function exportProgress(): string {
  return JSON.stringify(
    {
      app: "prepa-ats",
      version: 1,
      date: new Date().toISOString(),
      cards: getSrsRecords(),
      mistakes: getMistakesBook(),
      results: getChapterResults(),
    },
    null,
    1
  );
}

/**
 * Relit une sauvegarde et la fusionne avec la progression présente : rien n'est perdu.
 * Pour chaque carte, on garde l'enregistrement le plus travaillé.
 */
export function importProgress(json: string): { cards: number; mistakes: number } {
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde du site.");
  }
  if (data?.app !== "prepa-ats" || typeof data.cards !== "object" || typeof data.mistakes !== "object") {
    throw new Error("Ce fichier n'est pas une sauvegarde du site.");
  }

  const cards = getSrsRecords();
  let cardCount = 0;
  for (const [id, record] of Object.entries(data.cards as Record<string, SrsCardRecord>)) {
    if (typeof record?.dueTimestamp !== "number") continue;
    if (!cards[id] || (record.reviews ?? 0) > cards[id].reviews) cards[id] = record;
    cardCount++;
  }

  const mistakes = getMistakesBook();
  let mistakeCount = 0;
  for (const [id, record] of Object.entries(data.mistakes as Record<string, MistakeRecord>)) {
    if (typeof record?.questionText !== "string") continue;
    if (!mistakes[id] || record.lastFailedAt > mistakes[id].lastFailedAt) mistakes[id] = record;
    mistakeCount++;
  }

  const results = getChapterResults();
  for (const [key, result] of Object.entries((data.results ?? {}) as Record<string, ChapterResult>)) {
    if (typeof result?.last !== "number") continue;
    if (!results[key] || result.date > results[key].date) {
      results[key] = { ...result, best: Math.max(result.best ?? 0, results[key]?.best ?? 0) };
    }
  }

  write(SRS_KEY, cards);
  write(MISTAKES_KEY, mistakes);
  write(RESULTS_KEY, results);
  return { cards: cardCount, mistakes: mistakeCount };
}
