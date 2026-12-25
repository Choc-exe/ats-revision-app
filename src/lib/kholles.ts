import type { SubjectId } from "@/types/pedagogy";
import data from "../../content/kholles.json";

export interface KholleQuestion {
  prompt: string;
  hint?: string;
  solution: string;
}

export interface Kholle {
  id: string;
  subjectId: SubjectId;
  chapterId: string;
  title: string;
  exercises: { title: string; context?: string; questions: KholleQuestion[] }[];
}

/** Sujets d'oral, dans content/kholles.json */
export const KHOLLES = data as Kholle[];
