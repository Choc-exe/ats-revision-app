/**
 * Vrais sujets corrigés sur le site : l'élève lit le PDF officiel, puis se corrige ici.
 * Les énoncés ne nous appartiennent pas : content/annales/<matière>-<année>.mdx n'en garde que le numéro et la page.
 */
export interface SolvedQuestion {
  /** Numéro imprimé dans le sujet : « 12 », « 3a ». */
  label: string;
  title: string;
  /** Page du PDF officiel. */
  page: number;
  /** Section du cours à revoir : « sii/02-cinematique-solide#liaison-equivalente ». */
  course: string;
}

export interface SolvedPart {
  title: string;
  /** Exercice, quand les numéros repartent à 1 : « Exercice 2 ». Vide si le sujet numérote ses questions à la suite. */
  group: string;
  questions: SolvedQuestion[];
}

export interface SolvedPaper {
  subjectId: string;
  subjectTitle: string;
  year: number;
  title: string;
  pdf: string;
  report: string;
  minutes: number;
  /** Moyenne des candidats, d'après le concours. */
  mean: number;
  /** Français : deux exercices rédigés, notés par critères. « Question » devient « Critère ». */
  criteria: boolean;
  /** Nombre de questions sorties du programme : elles sont corrigées, mais ne comptent pas dans la note. */
  outdated: number;
  parts: SolvedPart[];
}

/** « Question » ou « Critère », selon l'épreuve. */
export const itemWord = (criteria: boolean) => (criteria ? "Critère" : "Question");

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";

/** Plan du sujet, lu dans les balises <Partie> et <Question> du corrigé. Les questions hors programme n'y sont pas. */
export function readParts(mdx: string): SolvedPart[] {
  const parts: SolvedPart[] = [];
  for (const [tag, name] of mdx.matchAll(/<(Partie|Question)\s[^>]*>/g)) {
    if (name === "Partie") parts.push({ title: attribute(tag, "titre"), group: attribute(tag, "groupe"), questions: [] });
    else if (!attribute(tag, "hors"))
      parts[parts.length - 1].questions.push({
        label: attribute(tag, "n"),
        title: attribute(tag, "titre"),
        page: Number(attribute(tag, "page")),
        course: attribute(tag, "cours"),
      });
  }
  return parts;
}

/** Questions marquées `hors="…"` : elles ne sont plus au programme. */
export const countOutdated = (mdx: string) => [...mdx.matchAll(/<Question\s[^>]*\bhors="/g)].length;

export const solvedHref = (subjectId: string, year: number) => `/annales/${subjectId}/${year}`;

/** La note est rangée avec celles des devoirs : « annales-sii/2026 ». */
export const solvedKey = (subjectId: string, year: number) => `annales-${subjectId}/${year}`;

/** Une question rapporte 0, la moitié ou tout. Le concours ne publie pas son barème : elles comptent toutes pareil. */
export const MARKS = [
  { value: "0", label: "0", share: 0 },
  { value: "1", label: "Moitié", share: 0.5 },
  { value: "2", label: "Tout", share: 1 },
];
export const NO_MARK = ".";
export const shareOf = (mark: string) => MARKS.find(({ value }) => value === mark)?.share ?? 0;

/** Note sur 20, au dixième. */
export const scoreOn20 = (marks: string) => Math.round((200 * [...marks].reduce((sum, mark) => sum + shareOf(mark), 0)) / marks.length) / 10;

/** « 12, 14 » ou « Exercice 1 : 3a, 5b ; exercice 2 : 1a ». */
export function questionList(parts: SolvedPart[], wanted: SolvedQuestion[], word = "Question"): string {
  const groups = new Map<string, string[]>();
  for (const part of parts) {
    const labels = part.questions.filter((question) => wanted.includes(question)).map(({ label }) => label);
    if (labels.length > 0) groups.set(part.group, [...(groups.get(part.group) ?? []), ...labels]);
  }
  return [...groups]
    .map(([group, labels], index) => {
      const name = index === 0 ? group : group.charAt(0).toLowerCase() + group.slice(1);
      return name ? `${name} : ${labels.join(", ")}` : `${word}${labels.length > 1 ? "s" : ""} ${labels.join(", ")}`;
    })
    .join(" ; ");
}

/** Questions où il manque des points, rangées par chapitre du cours, du plus grand manque au plus petit. */
export function chaptersToReview(questions: SolvedQuestion[], marks: string) {
  const chapters = new Map<string, { chapter: string; lost: number; questions: SolvedQuestion[] }>();
  questions.forEach((question, index) => {
    if (marks[index] === NO_MARK || shareOf(marks[index]) === 1) return;
    const chapter = question.course.split("#")[0];
    const entry = chapters.get(chapter) ?? { chapter, lost: 0, questions: [] };
    entry.lost += 1 - shareOf(marks[index]);
    entry.questions.push(question);
    chapters.set(chapter, entry);
  });
  return [...chapters.values()].sort((a, b) => b.lost - a.lost);
}

// ---------------------------------------------------------------- Copie gardée sur l'appareil

export interface SolvedCopy {
  /** Un caractère par question : « . » si elle n'est pas notée, puis « 0 », « 1 » ou « 2 ». */
  marks: string;
  /** Fin du chrono, ou null. */
  endsAt: number | null;
}

const KEY = "ats-annales-corrigees-v1";

function loadCopies(): Record<string, SolvedCopy> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function loadSolvedCopy(key: string, count: number): SolvedCopy {
  const copy = loadCopies()[key];
  const valid = typeof copy?.marks === "string" && copy.marks.length === count && /^[.012]+$/.test(copy.marks);
  return { marks: valid ? copy.marks : NO_MARK.repeat(count), endsAt: typeof copy?.endsAt === "number" ? copy.endsAt : null };
}

export function saveSolvedCopy(key: string, copy: SolvedCopy) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadCopies(), [key]: copy }));
  } catch {
    // Stockage indisponible : la correction continue sans sauvegarde.
  }
}
