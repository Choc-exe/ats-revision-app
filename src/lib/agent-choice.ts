import { ATS_CURRICULUM } from "@/lib/curriculum";

/** Durée et matières de la dernière séance : reprises par l'accueil et par la page de l'agent. */
export const DURATIONS = [10, 20, 40, 60];
const CHOICE_KEY = "ats-agent-v1";
const ALL = ATS_CURRICULUM.map((subject) => subject.id as string);

export interface AgentChoice {
  minutes: number;
  subjects: string[];
}

export function readChoice(): AgentChoice {
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? "{}");
    const subjects = (Array.isArray(saved.subjects) ? saved.subjects : []).filter((id: string) => ALL.includes(id));
    return { minutes: DURATIONS.includes(saved.minutes) ? saved.minutes : 20, subjects: subjects.length > 0 ? subjects : ALL };
  } catch {
    // Choix illisible : on garde les réglages de départ.
    return { minutes: 20, subjects: ALL };
  }
}

export function saveChoice(choice: AgentChoice) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));
  } catch {
    // Stockage bloqué : la séance démarre quand même.
  }
}
