import { getChapterById } from "@/lib/curriculum";
import { ORALS } from "@/lib/kholles";
import type { SubjectId } from "@/types/pedagogy";

const KEY = "ats-kholle-v1";

/** Où la voix devient du texte : sur l'appareil, ou chez l'éditeur du navigateur (Google, Microsoft, Apple). */
export type VoicePlace = "local" | "online";

/** Où en est l'oral ouvert. */
export interface RunState {
  /** Faux si l'élève lit seulement les corrigés, sans passer l'oral. */
  oral: boolean;
  /** -1 : pas commencé. Puis le rang de la partie (préparation, passage…), et enfin la correction. */
  step: number;
  /** Heure de fin de la partie en cours, ou null si le chrono est arrêté. */
  end: number | null;
  /** Secondes restantes quand le chrono est en pause. */
  left: number;
  /** Indices demandés, et nombre de questions posées par l'examinateur dans chaque exercice. */
  hints: string[];
  asked: Record<string, number>;
  /** Points donnés à chaque question, de 0 à 1 ; en anglais, à chaque critère, de 0 à 5. */
  shares: Record<string, number>;
  /** Ce que l'élève a dit pendant son passage, question par question. */
  said: Record<string, string>;
  /** Un exercice a été changé pendant la préparation. */
  replaced: boolean;
}

export const NEW_RUN: RunState = { oral: false, step: -1, end: null, left: 0, hints: [], asked: {}, shares: {}, said: {}, replaced: false };

export interface KholleChoice {
  subject: SubjectId;
  /** Chapitres du tirage, « matière/chapitre ». Vide : tout le programme. */
  chapters: string[];
  /** Oral commencé, pour le reprendre si la page a été fermée. */
  run?: { ids: string[]; state: RunState };
  /** Absent tant que l'élève n'a pas activé le micro. */
  voice?: VoicePlace;
}

export function readKholle(): KholleChoice {
  const start: KholleChoice = { subject: ORALS[0].id, chapters: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const known = (key: unknown) => typeof key === "string" && getChapterById(...(key.split("/", 2) as [string, string])) !== undefined;
    const { ids, state } = saved.run ?? {};
    return {
      subject: ORALS.find((oral) => oral.id === saved.subject)?.id ?? start.subject,
      chapters: Array.isArray(saved.chapters) ? saved.chapters.filter(known) : [],
      run: Array.isArray(ids) && typeof state?.step === "number" ? { ids, state: { ...NEW_RUN, ...state } } : undefined,
      voice: saved.voice === "local" || saved.voice === "online" ? saved.voice : undefined,
    };
  } catch {
    // Réglages illisibles : on garde ceux de départ.
    return start;
  }
}

export function saveKholle(choice: Partial<KholleChoice>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readKholle(), ...choice }));
  } catch {
    // Stockage bloqué : l'oral continue quand même.
  }
}
