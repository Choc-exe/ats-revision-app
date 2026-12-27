import type { SubjectId } from "@/types/pedagogy";

/**
 * Couleur de chaque matière, la même partout : accueil, barre latérale, en-tête de chapitre.
 * Le bleu reste aux boutons et le rouge aux formules à savoir : aucune matière ne les utilise.
 */
export const SUBJECT_STYLE: Record<SubjectId, { text: string; bar: string }> = {
  "physique-chimie": { text: "text-cyan-700 dark:text-cyan-400", bar: "bg-cyan-600 dark:bg-cyan-400" },
  mathematiques: { text: "text-violet-700 dark:text-violet-400", bar: "bg-violet-700 dark:bg-violet-400" },
  sii: { text: "text-[#b45309] dark:text-amber-400", bar: "bg-amber-500 dark:bg-amber-400" },
  informatique: { text: "text-green-700 dark:text-green-400", bar: "bg-green-700 dark:bg-green-400" },
  "francais-philosophie": { text: "text-pink-700 dark:text-pink-400", bar: "bg-pink-500 dark:bg-pink-400" },
  anglais: { text: "text-[#45556c] dark:text-slate-300", bar: "bg-slate-600 dark:bg-slate-300" },
};

export const subjectStyle = (id: string) => SUBJECT_STYLE[id as SubjectId] ?? SUBJECT_STYLE.anglais;
