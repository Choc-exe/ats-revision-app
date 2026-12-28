import type { DsRecord } from "@/lib/srs-storage";
import type { SubjectId } from "@/types/pedagogy";

export interface OralImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface OralQuestion {
  prompt: string;
  hint?: string;
  solution: string;
  /** Schéma affiché avec le corrigé. */
  figure?: OralImage;
}

/** Moitié du programme, ou genre du document en anglais. */
export type OralPart = "analyse" | "algebre" | "mecanique" | "electrique" | "article" | "image";

/** Un exercice de khôlle : content/kholles/<matière>.json */
export interface OralExercise {
  /** À ne jamais changer : la note de l'élève y est attachée. */
  id: string;
  subjectId: SubjectId;
  chapterId: string;
  part?: OralPart;
  title: string;
  context?: string;
  /** Document ou schéma de l'énoncé. */
  image?: OralImage;
  questions: OralQuestion[];
  /** Questions que l'examinateur peut ajouter pendant le passage. */
  asks: OralQuestion[];
}

/** Ce que la page affiche avant d'ouvrir un exercice. */
export type OralSummary = Pick<OralExercise, "id" | "subjectId" | "chapterId" | "part" | "title"> & { questions: number };

export interface OralPhase {
  id: "prepare" | "talk" | "interview";
  label: string;
  minutes: number;
  /** Consigne affichée pendant cette partie de l'oral. */
  advice: string;
}

export interface OralFormat {
  id: SubjectId;
  /** Nom court, pour le sélecteur. */
  label: string;
  title: string;
  rule: string;
  coefficient: number | null;
  phases: OralPhase[];
  /** Ordre d'affichage des exercices, quand la matière a deux moitiés. */
  parts: OralPart[];
}

export const PART_LABELS: Record<OralPart, string> = {
  analyse: "Analyse",
  algebre: "Algèbre",
  mecanique: "Génie mécanique",
  electrique: "Génie électrique",
  article: "Article",
  image: "Image",
};

const PREPARE: OralPhase = {
  id: "prepare",
  label: "Préparation",
  minutes: 30,
  advice: "Cherche les deux exercices, au brouillon. Les corrigés s'ouvriront après ton passage.",
};
const TALK: OralPhase = {
  id: "talk",
  label: "Passage",
  minutes: 25,
  advice: "Explique à voix haute, comme devant un jury. Commence par l'exercice que tu as le mieux préparé.",
};

/** Avec un seul exercice, la moitié du temps. */
const ALONE: OralPhase[] = [
  { ...PREPARE, minutes: 15, advice: "Cherche l'exercice au brouillon. Le corrigé s'ouvrira après ton passage." },
  { ...TALK, minutes: 12, advice: "Explique à voix haute, comme devant un jury, en écrivant les étapes du calcul." },
];

/** L'oral de chaque matière, d'après la notice (`NOTICE`, dans concours.ts). */
export const ORALS: OralFormat[] = [
  {
    id: "mathematiques",
    label: "Maths",
    title: "Oral de maths",
    rule: "Un exercice d'analyse et un exercice d'algèbre, présentés dans l'ordre que tu veux. Sans calculatrice.",
    coefficient: 2,
    phases: [PREPARE, TALK],
    parts: ["analyse", "algebre"],
  },
  {
    id: "physique-chimie",
    label: "Physique",
    title: "Oral de physique",
    rule: "Deux exercices sur deux thèmes différents, présentés dans l'ordre que tu veux.",
    coefficient: 2,
    phases: [PREPARE, TALK],
    parts: [],
  },
  {
    id: "sii",
    label: "SII",
    title: "Oral de SII",
    rule: "Génie mécanique ou génie électrique : le tirage en choisit un, avec deux exercices.",
    coefficient: 2,
    phases: [PREPARE, TALK],
    parts: ["mecanique", "electrique"],
  },
  {
    id: "anglais",
    label: "Anglais",
    title: "Oral d'anglais",
    rule: "Tu choisis un document en quelques secondes. Tu le présentes et tu le commentes, puis tu discutes avec le jury.",
    coefficient: 2,
    phases: [
      { id: "prepare", label: "Préparation", minutes: 25, advice: "Note des idées et des mots, pas des phrases entières. Cherche une question à laquelle ton commentaire va répondre." },
      { id: "talk", label: "Exposé", minutes: 10, advice: "Présente le document, résume-le, puis commente-le. Parle, ne lis pas tes notes." },
      { id: "interview", label: "Entretien", minutes: 10, advice: "Réponds à voix haute, avec au moins trois phrases et un exemple à chaque fois." },
    ],
    parts: ["article", "image"],
  },
  {
    id: "informatique",
    label: "Info",
    title: "Khôlle d'informatique",
    rule: "Le concours n'a pas d'oral d'informatique. Ces exercices servent pour les khôlles et pour l'écrit.",
    coefficient: null,
    phases: [PREPARE, TALK],
    parts: [],
  },
];

export const oralOf = (id: string) => ORALS.find((oral) => oral.id === id) ?? ORALS[0];

/** L'oral avec ce nombre d'exercices. En anglais, un seul document fait tout l'oral. */
export function oralWith(id: string, exercises: number): OralFormat {
  const oral = oralOf(id);
  return exercises === 1 && id !== "anglais" ? { ...oral, phases: ALONE } : oral;
}

/** La note de chaque exercice est rangée avec celles des devoirs : « kholle/math-suite-racine ». */
export const oralKey = (exerciseId: string) => `kholle/${exerciseId}`;

/** Un exercice jamais fait a le plus de chances de sortir, puis ceux qui ont été ratés. */
function chances(exercise: OralSummary, records: Record<string, DsRecord>): number {
  const record = records[oralKey(exercise.id)];
  if (!record) return 5;
  if (record.score < 10) return 3;
  return record.score < 14 ? 2 : 1;
}

function pick(items: OralSummary[], records: Record<string, DsRecord>): OralSummary | undefined {
  let left = Math.random() * items.reduce((sum, item) => sum + chances(item, records), 0);
  return items.find((item) => (left -= chances(item, records)) < 0) ?? items[items.length - 1];
}

/** Combien d'exercices le tirage peut donner : deux, ou un seul si les chapitres choisis n'en ont pas assez. */
export function drawSize(subjectId: SubjectId, pool: OralSummary[]): number {
  const halves = subjectId === "sii" ? oralOf(subjectId).parts.map((part) => pool.filter((exercise) => exercise.part === part)) : [pool];
  return Math.min(2, Math.max(...halves.map((half) => half.length)));
}

/** Même tirage qu'au concours. Il manque un exercice si les chapitres choisis n'en ont pas assez. */
export function drawOral(subjectId: SubjectId, pool: OralSummary[], records: Record<string, DsRecord>): OralSummary[] {
  const parts = oralOf(subjectId).parts.filter((part) => pool.some((exercise) => exercise.part === part));
  const from = (part?: OralPart) => pool.filter((exercise) => !part || exercise.part === part);
  let halves = [from(), from()];
  // En SII, l'oral porte sur une seule moitié : de préférence une moitié qui a deux exercices dans les chapitres choisis.
  // En maths et en anglais, il y a un sujet de chaque.
  if (subjectId === "sii") {
    const full = parts.filter((part) => from(part).length > 1);
    const choices = full.length > 0 ? full : parts;
    const part = choices[Math.floor(Math.random() * choices.length)];
    halves = [from(part), from(part)];
  } else if (parts.length === 2) halves = parts.map(from);

  const first = pick(halves[0], records);
  if (!first) return [];
  const others = halves[1].filter((exercise) => exercise.id !== first.id);
  const elsewhere = others.filter((exercise) => exercise.chapterId !== first.chapterId);
  const second = pick(elsewhere.length > 0 ? elsewhere : others, records);
  return second ? [first, second] : [first];
}

/** Autre exercice de la même moitié. Au concours de maths, ce changement coûte 25 % de la note. */
export function replaceExercise(drawn: OralSummary[], index: number, pool: OralSummary[], records: Record<string, DsRecord>): OralSummary | undefined {
  const old = drawn[index];
  const others = pool.filter((exercise) => exercise.part === old.part && !drawn.includes(exercise));
  const elsewhere = others.filter((exercise) => exercise.chapterId !== old.chapterId);
  return pick(elsewhere.length > 0 ? elsewhere : others, records);
}
export const REPLACE_PENALTY = 0.25;

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Note sur 20 d'un exercice : 16 points pour les questions, 4 pour celles de l'examinateur. */
export const exerciseScore = (questions: number[], asks: number[]) =>
  asks.length === 0 ? 20 * mean(questions) : 16 * mean(questions) + 4 * mean(asks);

/** L'oral d'anglais est noté sur quatre points de vue, 5 points chacun, tirés du rapport du jury. */
export const ENGLISH_CRITERIA = [
  { id: "document", label: "Compréhension du document", help: "Le sujet, les idées importantes, rien d'inventé" },
  { id: "plan", label: "Exposé organisé", help: "Une question, un plan, des mots de liaison, ton avis" },
  { id: "langue", label: "Qualité de l'anglais", help: "Grammaire, vocabulaire, prononciation" },
  { id: "echange", label: "Entretien", help: "Des réponses développées, en rapport avec la question" },
];
