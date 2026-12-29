/**
 * Vrais sujets d'anglais du concours : l'élève lit le PDF officiel et coche ses réponses sur le site.
 * Les questions et les articles ne nous appartiennent pas : content/anglais/annales.json n'en garde que le numéro,
 * la bonne lettre et une explication écrite pour ce site.
 */
export interface OfficialAnswer {
  /** Lettre attendue, puis une autre lettre acceptée si la question se discute : « c », « ad ». */
  right: string;
  /** Point de langue, pour les questions de grammaire et de vocabulaire : voir LANGUAGE_POINTS. */
  point?: string;
  why: string;
}

export interface OfficialPart {
  title: string;
  /** Numéro imprimé de la première question. */
  from: number;
  answers: OfficialAnswer[];
}

export interface OfficialPaper {
  year: number;
  pdf: string;
  /** Moyenne des candidats à l'écrit d'anglais, d'après le rapport du jury. */
  mean: number;
  parts: OfficialPart[];
}

export interface OfficialItem extends OfficialAnswer {
  number: number;
  part: string;
}

export const LETTERS = ["a", "b", "c", "d"];
/** Barème imprimé sur la première page des sujets. */
export const POINTS = { right: 3, wrong: -1, blank: 0 };
export const OFFICIAL_MINUTES = 120;

export const itemsOf = (paper: OfficialPaper): OfficialItem[] =>
  paper.parts.flatMap(({ title, from, answers }) => answers.map((answer, index) => ({ ...answer, number: from + index, part: title })));

/** Sans réponse, la lettre vaut « . ». */
export type AnswerStatus = "right" | "wrong" | "blank";
export const statusOf = (item: OfficialItem, letter: string): AnswerStatus =>
  !LETTERS.includes(letter) ? "blank" : item.right.includes(letter) ? "right" : "wrong";

export function scoreOf(items: OfficialItem[], answers: string) {
  const count = { right: 0, wrong: 0, blank: 0 };
  items.forEach((item, index) => count[statusOf(item, answers[index])]++);
  const points = count.right * POINTS.right + count.wrong * POINTS.wrong;
  const max = items.length * POINTS.right;
  return { ...count, points, max, mark: Math.max(0, (20 * points) / max) };
}

/** Réussite par point de langue, du plus faible au plus fort. */
export function pointScores(items: OfficialItem[], answers: string) {
  const groups = new Map<string, { point: string; right: number; total: number }>();
  items.forEach((item, index) => {
    if (!item.point) return;
    const group = groups.get(item.point) ?? { point: item.point, right: 0, total: 0 };
    group.total++;
    if (statusOf(item, answers[index]) === "right") group.right++;
    groups.set(item.point, group);
  });
  return [...groups.values()].sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total);
}

/** « 2026-3 », « 2026-47 » deviennent « 2026 (questions 3 et 47) ». */
export function officialList(references: string[]): string {
  const years = new Map<string, string[]>();
  for (const reference of references) {
    const [year, number] = reference.split("-");
    years.set(year, [...(years.get(year) ?? []), number]);
  }
  return [...years].map(([year, numbers]) => `${year} (question${numbers.length > 1 ? "s" : ""} ${numbers.join(" et ")})`).join(", ");
}

// ---------------------------------------------------------------- Copie gardée sur l'appareil

export interface OfficialCopy {
  /** Une lettre par question, dans l'ordre du sujet, et « . » sans réponse. */
  answers: string;
  startedAt: number;
  /** Fin des deux heures, ou null sans chrono. */
  endsAt: number | null;
  finishedAt: number | null;
}

const KEY = "ats-annales-anglais-v1";

/** La note est rangée avec celles des devoirs : « annales-anglais/2026 ». */
export const officialKey = (year: number) => `annales-anglais/${year}`;

export function loadCopies(): Record<string, OfficialCopy> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** Copie d'un sujet, si elle a bien une réponse par question. */
export function loadCopy(year: number, count: number): OfficialCopy | null {
  const copy = loadCopies()[year];
  return typeof copy?.answers === "string" && copy.answers.length === count ? copy : null;
}

export function saveCopy(year: number, copy: OfficialCopy | null) {
  const copies = loadCopies();
  if (copy) copies[year] = copy;
  else delete copies[year];
  try {
    localStorage.setItem(KEY, JSON.stringify(copies));
  } catch {
    // Stockage indisponible : la copie continue sans sauvegarde.
  }
}

export const answered = (copy: OfficialCopy) => [...copy.answers].filter((letter) => LETTERS.includes(letter)).length;
