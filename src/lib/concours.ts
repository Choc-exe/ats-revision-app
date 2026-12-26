import type { SubjectId } from "@/types/pedagogy";

/**
 * Année préparée : rentrée en ATS en septembre 2027, concours au printemps 2028.
 *
 * La notice 2028 n'est pas encore parue. Les coefficients et les durées viennent de la notice 2027 :
 * https://www.concoursats.fr/pdfs/ats/NOTICE_ATS_2027.pdf
 * Quand la notice 2028 sort : mettre à jour notice et noticeSession, écrire les vraies dates,
 * puis passer datesConfirmed à true.
 */
export const CONCOURS = {
  session: 2028,
  noticeSession: 2027,
  notice: "https://www.concoursats.fr/pdfs/ats/NOTICE_ATS_2027.pdf",
  site: "https://www.concoursats.fr/",
  /** Rentrée des élèves, arrêté du 21 juillet 2026 (calendrier scolaire 2027-2028). */
  schoolStart: "2027-09-02T08:00:00+02:00",
  schoolStartLabel: "2 septembre 2027",
  /** Date estimée d'après la session 2027, qui commençait le 3 mai. */
  writtenStart: "2028-05-02T08:00:00+02:00",
  writtenLabel: "début mai 2028",
  oralLabel: "fin juin 2028",
  datesConfirmed: false,
};

/** Précise qu'une date du concours est une estimation, tant que la notice n'est pas parue. */
export const TO_CONFIRM = CONCOURS.datesConfirmed ? "" : " (à confirmer)";

/** Vrai jusqu'au jour de la rentrée : le site sert alors à prendre de l'avance. */
export const isBeforeSchool = (now = Date.now()) => now < new Date(CONCOURS.schoolStart).getTime();

export const EXAMS: Record<SubjectId, { written: string | null; oral: string | null }> = {
  "physique-chimie": { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  mathematiques: { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  sii: { written: "Écrit 5 h, coef. 4", oral: "Oral coef. 2" },
  informatique: { written: "Dans les écrits de maths et de physique", oral: null },
  "francais-philosophie": { written: "Écrit 4 h, coef. 2", oral: "pas d'oral" },
  anglais: { written: "QCM 2 h, coef. 2", oral: "Oral coef. 2" },
};
