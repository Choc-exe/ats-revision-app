import type { FlashcardItem, QcmBankItem } from "@/types/pedagogy";
import type { SessionBlock, SessionItem } from "@/lib/agent";
import { meanTier, orderBank, pickBankEvenly, pickCardsEvenly, questionTier } from "@/lib/priority";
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
}

/** Répartit « total » entre QCM et cartes. S'il manque des cartes ou des questions, l'autre type complète. */
export function splitCounts(data: EnglishData, parts: Set<EnglishPart>, total: number, qcmShare: number) {
  const questions = data.bank.filter((item) => parts.has(partOfQuestion(item))).length;
  const cards = data.cards.filter((card) => parts.has(partOfCard(card))).length;
  const wantedCards = Math.min(cards, total - Math.round((total * qcmShare) / 100));
  const qcm = Math.min(questions, total - wantedCards);
  return { qcm, cards: Math.min(cards, total - qcm) };
}

/** Les articles comptent comme une partie parmi celles choisies : ils en prennent une part égale. */
const articleShareOf = (parts: Set<EnglishPart>, qcm: number) => (parts.has("articles") ? Math.ceil(qcm / parts.size) : 0);

const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Durée approximative d'une séance, avant son tirage. */
export function estimateMinutes(parts: Set<EnglishPart>, { qcm, cards }: { qcm: number; cards: number }) {
  const reading = articleShareOf(parts, qcm);
  return minutesOf((qcm - reading) * QUESTION_TIME + reading * ARTICLE_QUESTION_TIME + cards * CARD_TIME);
}

export function buildEnglishSession(
  data: EnglishData,
  { parts, total, qcmShare }: { parts: Set<EnglishPart>; total: number; qcmShare: number }
): SessionBlock[] {
  const counts = splitCounts(data, parts, total, qcmShare);
  const pool = (part: EnglishPart) => data.bank.filter((item) => partOfQuestion(item) === part);

  const classic = ENGLISH_PARTS.map((part) => part.id).filter((id) => id !== "articles" && parts.has(id));
  const pools = classic.map(pool);
  const available = pools.reduce((sum, list) => sum + list.length, 0);
  const articleShare = articleShareOf(parts, counts.qcm);
  // Plus d'article nouveau, alors qu'il reste des questions nouvelles ailleurs : elles prennent la place.
  const tier = questionTier();
  const newOnes = (items: QcmBankItem[]) => items.filter((item) => tier(item) === 0).length;
  const seenArticles = Math.max(0, articleShare - newOnes(pool("articles")));
  const spare = Math.max(0, newOnes(pools.flat()) - (counts.qcm - articleShare));
  const articleCount = Math.max(articleShare - Math.min(seenArticles, spare), counts.qcm - available);
  const questions = pickBankEvenly(pools, counts.qcm - articleCount);

  // Les questions d'un même article se suivent : on ne relit pas le texte à chaque fois.
  const articles = new Map<string, QcmBankItem[]>();
  if (articleCount > 0) {
    for (const item of data.bank) {
      const title = item.question.context?.title;
      if (title) articles.set(title, [...(articles.get(title) ?? []), item]);
    }
  }
  const titleOf = (item: QcmBankItem) => item.question.context?.title ?? "";
  const chosen = shuffleArray([...articles.values()])
    .sort((a, b) => meanTier(a) - meanTier(b))
    .flatMap(orderBank)
    .sort((a, b) => tier(a) - tier(b))
    .slice(0, articleCount);
  const reading = [...new Set(chosen.map(titleOf))].flatMap((title) => chosen.filter((item) => titleOf(item) === title));

  const cardPools = classic.map((part) => data.cards.filter((card) => partOfCard(card) === part));
  const cards = pickCardsEvenly(cardPools, counts.cards);

  // Questions et cartes sont réparties régulièrement dans la séance.
  const spread = (items: SessionItem[]) => items.map((item, index) => ({ item, at: (index + 0.5) / items.length }));
  const mixed = [
    ...spread(questions.map((item) => ({ kind: "question", item }))),
    ...spread(cards.map((card) => ({ kind: "card", card }))),
  ]
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);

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
