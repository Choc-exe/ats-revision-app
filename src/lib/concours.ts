import type { SubjectId } from "@/types/pedagogy";

/** Dernière notice parue : elle donne les coefficients et les durées affichés sur le site. */
export const NOTICE = {
  year: 2027,
  url: "https://www.concoursats.fr/pdfs/ats/NOTICE_ATS_2027.pdf",
};

/** Dernier rapport du jury : élèves entrés dans chaque école (`src/lib/ecoles.ts`) et bilan de la session. */
export const JURY_REPORT = {
  year: 2026,
  url: "https://www.concoursats.fr/pdfs/ats/annales/2026/Rapport_Jury_ATS_2026.pdf",
  /** Présents à tous les écrits, puis classés dans au moins une école. */
  present: 965,
  ranked: 485,
};

/** Liste de vœux et écoles sur dossier, d'après la notice. */
export const WISHES = {
  period: "du 1er mars au 1er juillet 2027 à midi",
  polytech: "du 13 janvier au 2 avril 2027",
  registration: "avant le 28 janvier 2027",
};

export interface Session {
  year: number;
  /** Rentrée des élèves en classe ATS, l'année du concours. */
  schoolStart: string;
  schoolStartLabel: string;
  registrationEnd?: string;
  writtenStart: string;
  writtenLabel: string;
  oralLabel: string;
  /** Après ce jour, le site propose la session suivante par défaut. */
  end: string;
  /** Faux tant que la notice de l'année n'est pas parue : les dates sont alors estimées. */
  confirmed: boolean;
}

/**
 * Sessions du concours que l'on peut préparer sur le site, de la plus proche à la plus lointaine.
 * Chaque année : corriger les dates avec la nouvelle notice, puis ajouter la session suivante.
 */
export const SESSIONS: Session[] = [
  {
    year: 2027,
    schoolStart: "2026-09-01T08:00:00+02:00",
    schoolStartLabel: "1er septembre 2026",
    registrationEnd: "2027-01-28T17:00:00+01:00",
    writtenStart: "2027-05-03T08:00:00+02:00",
    writtenLabel: "du 3 au 5 mai 2027",
    oralLabel: "du 21 au 25 juin 2027",
    end: "2027-06-25T20:00:00+02:00",
    confirmed: true,
  },
  {
    year: 2028,
    // Arrêté du 21 juillet 2026, calendrier scolaire 2027-2028.
    schoolStart: "2027-09-02T08:00:00+02:00",
    schoolStartLabel: "2 septembre 2027",
    // Dates estimées d'après la session 2027.
    writtenStart: "2028-05-02T08:00:00+02:00",
    writtenLabel: "début mai 2028",
    oralLabel: "fin juin 2028",
    end: "2028-06-30T20:00:00+02:00",
    confirmed: false,
  },
];

/** Prochaine session, pour un visiteur qui n'a rien choisi. */
export function defaultSession(now = Date.now()): Session {
  return SESSIONS.find((session) => new Date(session.end).getTime() > now) ?? SESSIONS[SESSIONS.length - 1];
}

/** Session choisie, ou la prochaine si elle est inconnue ou passée. */
export function getSession(year: number | undefined, now = Date.now()): Session {
  const chosen = SESSIONS.find((session) => session.year === year);
  return chosen && new Date(chosen.end).getTime() > now ? chosen : defaultSession(now);
}

export const toConfirm = (session: Session) => (session.confirmed ? "" : " (à confirmer)");

export const EXAMS: Record<SubjectId, { written: string | null; oral: string | null }> = {
  "physique-chimie": { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  mathematiques: { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  sii: { written: "Écrit 5 h, coef. 4", oral: "Oral coef. 2" },
  informatique: { written: "Dans les écrits de maths et de physique", oral: null },
  "francais-philosophie": { written: "Écrit 4 h, coef. 2", oral: "pas d'oral" },
  anglais: { written: "QCM 2 h, coef. 2", oral: "Oral coef. 2" },
};
