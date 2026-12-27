import { getChapterById, getSubjectById } from "@/lib/curriculum";

/** Dernière partie de chapitre ouverte sur cet appareil : l'accueil propose de la reprendre. */
export const LAST_PAGE_KEY = "ats-last-page-v1";

export interface LastPage {
  subjectId: string;
  chapterId: string;
  tab: string;
}

export const TAB_NAMES: Record<string, string> = {
  cours: "cours",
  synthese: "fiche",
  flashcards: "cartes",
  qcm: "QCM",
  exercices: "exercices",
  ds: "devoir",
};

export function saveLastPage(page: LastPage) {
  try {
    localStorage.setItem(LAST_PAGE_KEY, JSON.stringify(page));
  } catch {
    // Stockage bloqué : l'accueil ne propose rien à reprendre.
  }
}

/** Null si rien n'est enregistré, ou si le chapitre n'existe plus. */
export function getLastPage(): LastPage | null {
  try {
    const page = JSON.parse(localStorage.getItem(LAST_PAGE_KEY) ?? "null") as LastPage | null;
    const known = page && page.tab in TAB_NAMES && getSubjectById(page.subjectId)?.chapters.some((c) => c.id === page.chapterId);
    return known && getChapterById(page.subjectId, page.chapterId) ? page : null;
  } catch {
    return null;
  }
}
