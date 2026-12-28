import { getChapterById } from "@/lib/curriculum";
import type { DsItem } from "@/lib/ds";
import type { SubjectId } from "@/types/pedagogy";

/** Dossier des sujets, adresse de la page et début de l'identifiant des notes : « concours-blanc/mathematiques ». */
export const MOCK_EXAM = "concours-blanc";

export interface MockPaper {
  id: SubjectId;
  title: string;
  /** Ce que contient le sujet, en quelques mots. */
  about: string;
  coefficient: number;
  /** Premier, deuxième ou troisième jour des écrits. */
  day: 1 | 2 | 3;
  /** Début et fin, en heures : 8.5 pour 8 h 30. */
  start: number;
  end: number;
}

/**
 * Les cinq épreuves, aux horaires et aux coefficients de la notice (`NOTICE`, dans concours.ts).
 * Sujets et corrigés : content/concours-blanc/<matière>.mdx.
 */
export const MOCK_PAPERS: MockPaper[] = [
  { id: "mathematiques", title: "Mathématiques", about: "Quatre exercices et du Python", coefficient: 3, day: 1, start: 8.5, end: 11.5 },
  { id: "francais-philosophie", title: "Français", about: "Résumé en 120 mots, puis dissertation", coefficient: 2, day: 1, start: 13.5, end: 17.5 },
  { id: "physique-chimie", title: "Sciences physiques", about: "Autour du monde à la voile", coefficient: 3, day: 2, start: 8.5, end: 11.5 },
  { id: "anglais", title: "Anglais", about: "QCM de 100 questions", coefficient: 2, day: 2, start: 13.5, end: 15.5 },
  { id: "sii", title: "Sciences industrielles", about: "Un téléphérique en ville", coefficient: 4, day: 3, start: 8, end: 13 },
];

/** « 8 h 30 ». */
export const formatHour = (hour: number) => `${Math.floor(hour)} h${hour % 1 ? ` ${Math.round((hour % 1) * 60)}` : ""}`;

export interface ReviewChapter {
  href: string;
  title: string;
  /** Questions du sujet qui portent sur ce chapitre, avec leurs points (partagés si elles portent sur plusieurs chapitres). */
  questions: { label: string; points: number }[];
}

/**
 * Chapitre de chaque question, lu en tête du sujet :
 *   revoir:
 *     mathematiques/10-series-numeriques-fourier: 15, 27-30
 *     francais-philosophie/01-methodologie-resume-dissertation: Partie I
 * Un chapitre inconnu ou une question oubliée arrête la construction du site.
 */
export function readReview(data: unknown, scale: DsItem[], name: string): ReviewChapter[] {
  /** Nombre de chapitres de chaque question. */
  const shared = new Map<string, number>();
  const chapters = Object.entries((data ?? {}) as Record<string, unknown>).map(([key, value]) => {
    const [subjectId, chapterId] = key.split("/");
    const chapter = getChapterById(subjectId, chapterId);
    if (chapter?.id !== chapterId) throw new Error(`${name} : chapitre inconnu « ${key} »`);
    const items = String(value)
      .split(",")
      .map((text) => text.trim())
      .flatMap((text) => {
        const range = text.match(/^(\d+)(?:-(\d+))?$/);
        const found = scale.filter((item) => {
          const rank = Number(item.label.match(/^Question (\d+)$/)?.[1]);
          return range ? rank >= Number(range[1]) && rank <= Number(range[2] ?? range[1]) : item.label.startsWith(`${text} `);
        });
        if (found.length === 0) throw new Error(`${name} : « ${text} » ne désigne aucune question`);
        return found;
      });
    items.forEach((item) => shared.set(item.label, (shared.get(item.label) ?? 0) + 1));
    return { href: `/${subjectId}/${chapterId}/cours`, title: chapter.title, items };
  });
  const forgotten = scale.filter((item) => !shared.has(item.label)).map((item) => item.label);
  if (forgotten.length > 0) throw new Error(`${name} : pas de chapitre pour ${forgotten.join(", ")}`);
  return chapters.map(({ items, ...chapter }) => ({
    ...chapter,
    questions: items.map((item) => ({ label: item.label, points: item.max / shared.get(item.label)! })),
  }));
}
