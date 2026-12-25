import type { QcmQuestion } from "@/types/pedagogy";

export interface ExamItem {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  question: QcmQuestion;
}

export interface ExamSettings {
  /** Durée en minutes, 0 pour un test sans limite. */
  minutes: number;
  /** Retire un tiers de point par mauvaise réponse. */
  negative: boolean;
  /** Montre le corrigé après chaque réponse. */
  immediate: boolean;
  label: string;
}

export interface Exam {
  items: ExamItem[];
  settings: ExamSettings;
  answers: Record<string, string>;
  flagged: string[];
  index: number;
  endsAt: number | null;
  startedAt: number;
  finishedAt: number | null;
}

const KEY = "ats-exam-current-v1";

export function loadExam(): Exam | null {
  try {
    const exam = JSON.parse(localStorage.getItem(KEY) ?? "null") as Exam | null;
    return exam?.items?.length && exam.finishedAt === null ? exam : null;
  } catch {
    return null;
  }
}

export function saveExam(exam: Exam | null) {
  try {
    if (exam && exam.finishedAt === null) localStorage.setItem(KEY, JSON.stringify(exam));
    else localStorage.removeItem(KEY);
  } catch {
    // Stockage indisponible : le test continue sans sauvegarde.
  }
}
