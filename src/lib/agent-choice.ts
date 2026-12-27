import { ATS_CURRICULUM, getChapterById, isInProgram } from "@/lib/curriculum";
import { chapterKey } from "@/lib/srs-storage";

/** Réglages de la dernière séance : repris par l'accueil et par la page de l'agent. */
export const DURATIONS = [10, 20, 40, 60];
const CHOICE_KEY = "ats-agent-v1";

/** « check » : faire le point, une question par chapitre. « agent » : il choisit. « chapters » : l'élève coche ses chapitres. */
export type ProgramMode = "check" | "agent" | "chapters";

export interface AgentChoice {
  minutes: number;
  /** Absent tant que l'élève n'a rien choisi. */
  mode?: ProgramMode;
  /** Chapitres cochés, « matière/chapitre ». */
  chapters: string[];
}

export function readChoice(): AgentChoice {
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? "{}");
    const minutes = DURATIONS.includes(saved.minutes) ? saved.minutes : 20;
    const mode = (["check", "agent", "chapters"] as const).find((id) => id === saved.mode);
    const known = (key: unknown) => typeof key === "string" && getChapterById(...(key.split("/", 2) as [string, string])) !== undefined;
    if (mode) return { minutes, mode, chapters: Array.isArray(saved.chapters) ? saved.chapters.filter(known) : [] };
    // Ancien réglage : des matières entières. S'il en manquait, on coche les chapitres de celles qui restaient.
    const subjects = ATS_CURRICULUM.filter((subject) => Array.isArray(saved.subjects) && saved.subjects.includes(subject.id));
    if (subjects.length === 0 || subjects.length === ATS_CURRICULUM.length) return { minutes, chapters: [] };
    return {
      minutes,
      mode: "chapters",
      chapters: subjects.flatMap((subject) => subject.chapters.map((chapter) => chapterKey(subject.id, chapter.id))),
    };
  } catch {
    // Choix illisible : on garde les réglages de départ.
    return { minutes: 20, chapters: [] };
  }
}

export function saveChoice(choice: AgentChoice) {
  try {
    localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));
  } catch {
    // Stockage bloqué : la séance démarre quand même.
  }
}

/** Chapitres cochés qui sont au programme de cette session du concours. */
export const chosenChapters = ({ chapters }: AgentChoice, session: number) =>
  chapters.filter((key) => isInProgram(...(key.split("/", 2) as [string, string]), session));

/** Mode réellement utilisé. « Faire le point » ne sert que la première fois, et il faut au moins un chapitre coché. */
export function modeOf(choice: AgentChoice, beginner: boolean, session: number): ProgramMode {
  const { mode } = choice;
  if (mode === "chapters" && chosenChapters(choice, session).length > 0) return mode;
  if (mode === "agent" || !beginner) return "agent";
  return "check";
}

/** « Mathématiques, Ondes et 2 autres chapitres » : une matière entière est citée par son nom. */
export function nameChapters(keys: string[], session: number, limit = 3): string {
  const chosen = new Set(keys);
  const names: { name: string; size: number }[] = [];
  let whole = 0;
  for (const subject of ATS_CURRICULUM) {
    const all = subject.chapters.filter((chapter) => isInProgram(subject.id, chapter.id, session));
    const own = all.filter((chapter) => chosen.has(chapterKey(subject.id, chapter.id)));
    if (own.length === all.length) whole++;
    if (own.length > 1 && own.length === all.length) names.push({ name: subject.shortTitle, size: own.length });
    else names.push(...own.map((chapter) => ({ name: chapter.title, size: 1 })));
  }
  if (whole === ATS_CURRICULUM.length) return "Tout le programme";
  const shown = names.length > limit ? names.slice(0, limit - 1) : names;
  const others = names.slice(shown.length).reduce((sum, { size }) => sum + size, 0);
  // Les titres contiennent souvent « et » : une virgule entre eux, c'est plus clair.
  const list = shown.map(({ name }) => name).join(", ");
  return others > 0 ? `${list} et ${others} autre${others > 1 ? "s" : ""} chapitre${others > 1 ? "s" : ""}` : list;
}
