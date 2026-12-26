import type { FlashcardItem, QcmBankItem, QcmSource } from "@/types/pedagogy";
import { getMistakesBook, getSeenQuestions, getSrsRecords, isDue } from "@/lib/srs-storage";
import { interleave, shuffleArray } from "@/lib/text";

/**
 * Règle de tirage commune à tout le site, pour les QCM et les cartes :
 * 1. ce qui n'a jamais été vu ; 2. ce qui a été raté ; 3. ce qui est déjà juste, du plus ancien au plus récent.
 */
type Tier = 0 | 1 | 2;

interface Priority<T> {
  tier: (item: T) => Tier;
  /** Trie les éléments d'un même niveau : le plus petit d'abord. */
  age: (item: T) => number;
}

/** Mélange, puis range par priorité. À égalité, le hasard décide. */
function order<T>(items: T[], { tier, age }: Priority<T>): T[] {
  return shuffleArray(items).sort((a, b) => tier(a) - tier(b) || age(a) - age(b));
}

/** Priorité des questions. Une erreur reste une erreur jusqu'à deux bonnes réponses de suite. */
function questionPriority<T>(sourceOf: (item: T) => QcmSource): Priority<T> {
  const mistakes = getMistakesBook();
  const seen = getSeenQuestions();
  return {
    tier: (item) => {
      const { id } = sourceOf(item);
      return mistakes[id] ? 1 : seen[id] ? 2 : 0;
    },
    age: (item) => {
      const { id } = sourceOf(item);
      return mistakes[id]?.lastFailedAt ?? seen[id] ?? 0;
    },
  };
}

/** Priorité des cartes : jamais vues, puis « À revoir », puis les autres, en commençant par celles à échéance. */
function cardPriority(): Priority<FlashcardItem> {
  const records = getSrsRecords();
  return {
    tier: ({ id }) => (!records[id] ? 0 : records[id].lastRating === "again" ? 1 : 2),
    age: ({ id }) => (!records[id] ? 0 : isDue(records[id]) ? records[id].dueTimestamp - Date.now() : records[id].dueTimestamp),
  };
}

export const orderQuestions = (questions: QcmSource[]) => order(questions, questionPriority((question: QcmSource) => question));
export const orderBank = (items: QcmBankItem[]) => order(items, questionPriority((item: QcmBankItem) => item.question));
export const orderCards = (cards: FlashcardItem[]) => order(cards, cardPriority());

/**
 * Tirage équilibré entre plusieurs listes (les chapitres). La priorité passe avant l'équilibre :
 * aucune question déjà vue ne sort tant qu'il en reste une nouvelle dans une autre liste.
 */
function pickEvenly<T>(lists: T[][], count: number, priority: Priority<T>): T[] {
  const sorted = shuffleArray(lists).map((list) => order(list, priority));
  return ([0, 1, 2] as Tier[])
    .flatMap((tier) => interleave(sorted.map((list) => list.filter((item) => priority.tier(item) === tier))))
    .slice(0, count);
}

export const pickBankEvenly = (lists: QcmBankItem[][], count: number) =>
  pickEvenly(lists, count, questionPriority((item: QcmBankItem) => item.question));
export const pickCardsEvenly = (lists: FlashcardItem[][], count: number) => pickEvenly(lists, count, cardPriority());

/** Niveau de priorité d'une carte, de 0 (jamais vue) à 2 (déjà sue). */
export const cardTier = () => cardPriority().tier;

/** Niveau de priorité d'une question, de 0 (jamais vue) à 2 (déjà juste). */
export const questionTier = () => questionPriority((item: QcmBankItem) => item.question).tier;

/** Moyenne des niveaux : une série jamais commencée vaut 0. Sert à choisir un article entier. */
export function meanTier(items: QcmBankItem[]): number {
  const tier = questionTier();
  return items.reduce((sum, item) => sum + tier(item), 0) / items.length;
}
