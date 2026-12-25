import type { SubjectId } from "@/types/pedagogy";

/**
 * Informations officielles du concours ATS, session 2027.
 * Source : notice 2027, https://www.concoursats.fr/pdfs/ats/NOTICE_ATS_2027.pdf
 * À mettre à jour chaque année avec la nouvelle notice.
 */
export const CONCOURS = {
  session: 2027,
  notice: "https://www.concoursats.fr/pdfs/ats/NOTICE_ATS_2027.pdf",
  site: "https://www.concoursats.fr/",
  registrationEnd: "2027-01-28T17:00:00+01:00",
  writtenStart: "2027-05-03T08:00:00+02:00",
  writtenLabel: "du 3 au 5 mai 2027",
  oralStart: "2027-06-21T08:00:00+02:00",
  oralLabel: "du 21 au 25 juin 2027",
};

export const EXAMS: Record<SubjectId, { written: string | null; oral: string | null }> = {
  "physique-chimie": { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  mathematiques: { written: "Écrit 3 h, coef. 3", oral: "Oral coef. 2" },
  sii: { written: "Écrit 5 h, coef. 4", oral: "Oral coef. 2" },
  informatique: { written: "Dans les écrits de maths et de physique", oral: null },
  "francais-philosophie": { written: "Écrit 4 h, coef. 2", oral: "pas d'oral" },
  anglais: { written: "QCM 2 h, coef. 2", oral: "Oral coef. 2" },
};
