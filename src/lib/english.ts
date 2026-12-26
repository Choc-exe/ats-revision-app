import type { FlashcardItem, QcmBankItem } from "@/types/pedagogy";
import { interleave, type SessionBlock, type SessionItem } from "@/lib/agent";
import { isDue, type MistakeRecord, type SrsCardRecord } from "@/lib/srs-storage";
import { shuffleArray } from "@/lib/text";

/** Séance d'anglais : l'élève choisit les parties, la longueur et la part de QCM et de cartes. */
export type EnglishPart = "grammaire" | "vocabulaire" | "methode" | "articles";

export const ENGLISH_PARTS: { id: EnglishPart; label: string }[] = [
  { id: "grammaire", label: "Grammaire" },
  { id: "vocabulaire", label: "Vocabulaire" },
  { id: "methode", label: "Compréhension et oral" },
  { id: "articles", label: "Articles" },
];

export const partLabel = (id: EnglishPart) => ENGLISH_PARTS.find((part) => part.id === id)!.label;

const CHAPTERS: Record<string, EnglishPart> = { "01": "grammaire", "02": "methode", "03": "vocabulaire" };

/** Durées moyennes, en secondes. */
const QUESTION_TIME = 40;
const ARTICLE_QUESTION_TIME = 75;
const CARD_TIME = 20;

export const partOfQuestion = (item: QcmBankItem): EnglishPart =>
  item.question.context ? "articles" : CHAPTERS[item.chapterId.slice(0, 2)];
export const partOfCard = (card: FlashcardItem): EnglishPart => CHAPTERS[(card.chapterId ?? "").slice(0, 2)];

export interface EnglishData {
  bank: QcmBankItem[];
  cards: FlashcardItem[];
  records: Record<string, SrsCardRecord>;
  mistakes: Record<string, MistakeRecord>;
  /** Date de la dernière réponse à chaque question. */
  seen: Record<string, number>;
}

/** Répartit « total » entre QCM et cartes. S'il manque des cartes ou des questions, l'autre type complète. */
export function splitCounts(data: EnglishData, parts: Set<EnglishPart>, total: number, qcmShare: number) {
  const questions = data.bank.filter((item) => parts.has(partOfQuestion(item))).length;
  const cards = data.cards.filter((card) => parts.has(partOfCard(card))).length;
  const wantedCards = Math.min(cards, total - Math.round((total * qcmShare) / 100));
  const qcm = Math.min(questions, total - wantedCards);
  return { qcm, cards: Math.min(cards, total - qcm) };
}

/** Prend autant d'éléments dans chaque partie, en passant à la suivante quand une partie est vide. */
const pickEvenly = <T,>(lists: T[][], count: number): T[] => interleave(shuffleArray(lists)).slice(0, count);

const compare = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);

export function buildEnglishSession(
  data: EnglishData,
  { parts, total, qcmShare }: { parts: Set<EnglishPart>; total: number; qcmShare: number }
): SessionBlock[] {
  const counts = splitCounts(data, parts, total, qcmShare);
  const lastSeen = (item: QcmBankItem) => data.seen[item.question.id] ?? 0;

  // Un quart d'erreurs au plus, puis les questions jamais vues, puis les plus anciennes.
  const isMistake = (item: QcmBankItem) => Boolean(data.mistakes[item.question.id]);
  const oldMistakes = shuffleArray(
    data.bank.filter((item) => isMistake(item) && partOfQuestion(item) !== "articles" && parts.has(partOfQuestion(item)))
  ).slice(0, Math.floor(counts.qcm / 4));
  const chosen = new Set(oldMistakes.map((item) => item.question.id));
  const rank = (item: QcmBankItem) => (chosen.has(item.question.id) ? -1 : isMistake(item) ? Infinity : lastSeen(item));
  const pool = (part: EnglishPart) =>
    shuffleArray(data.bank.filter((item) => partOfQuestion(item) === part)).sort((a, b) => compare(rank(a), rank(b)));

  const classic = ENGLISH_PARTS.map((part) => part.id).filter((id) => id !== "articles" && parts.has(id));
  const pools = classic.map(pool);
  const available = pools.reduce((sum, list) => sum + list.length, 0);
  const articleShare = parts.has("articles") ? Math.ceil(counts.qcm / (classic.length + 1)) : 0;
  const articleCount = Math.max(articleShare, counts.qcm - available);
  const questions = pickEvenly(pools, counts.qcm - articleCount);

  // Les questions d'un même article se suivent : on ne relit pas le texte à chaque fois.
  const articles = new Map<string, QcmBankItem[]>();
  if (articleCount > 0) {
    for (const item of data.bank) {
      const title = item.question.context?.title;
      if (title) articles.set(title, [...(articles.get(title) ?? []), item]);
    }
  }
  const mean = (items: QcmBankItem[]) => items.reduce((sum, item) => sum + lastSeen(item), 0) / items.length;
  const reading = shuffleArray([...articles.values()])
    .sort((a, b) => mean(a) - mean(b))
    .flatMap((items) => [...items].sort((a, b) => lastSeen(a) - lastSeen(b)))
    .slice(0, articleCount);

  // Cartes à revoir aujourd'hui, puis cartes nouvelles, puis les autres.
  const cardRank = (card: FlashcardItem) => {
    const record = data.records[card.id];
    return !record ? 1 : isDue(record) ? 0 : 2;
  };
  const cardPools = classic.map((part) =>
    shuffleArray(data.cards.filter((card) => partOfCard(card) === part)).sort((a, b) => cardRank(a) - cardRank(b))
  );
  const cards = pickEvenly(cardPools, counts.cards);

  // Questions et cartes sont réparties régulièrement dans la séance.
  const spread = (items: SessionItem[]) => items.map((item, index) => ({ item, at: (index + 0.5) / items.length }));
  const mixed = [
    ...spread(questions.map((item) => ({ kind: "question", item }))),
    ...spread(cards.map((card) => ({ kind: "card", card }))),
  ]
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);

  const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));
  const blocks: SessionBlock[] = [];
  if (mixed.length > 0) {
    const minutes = minutesOf(questions.length * QUESTION_TIME + cards.length * CARD_TIME);
    blocks.push({ title: "Anglais", reason: "", minutes, items: mixed });
  }
  if (reading.length > 0) {
    blocks.push({
      title: "Compréhension d'article",
      reason: "",
      minutes: minutesOf(reading.length * ARTICLE_QUESTION_TIME),
      items: reading.map((item) => ({ kind: "question", item })),
    });
  }
  return blocks;
}
