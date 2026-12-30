import type { SubjectId } from "@/types/pedagogy";

/**
 * Couleur de chaque matière, la même partout : accueil, barre latérale, en-tête de chapitre, cartes.
 * Le bleu reste aux boutons et le rouge aux formules à savoir : aucune matière ne les utilise.
 * « tint » colore une carte : sa courbe, son trait et son quadrillage. En SII, c'est un orange : le jaune y sert de référence.
 */
export const SUBJECT_STYLE: Record<SubjectId, { text: string; bar: string; tint: string }> = {
  "physique-chimie": { text: "text-cyan-700 dark:text-cyan-400", bar: "bg-cyan-600 dark:bg-cyan-400", tint: "[--tint:var(--color-cyan-600)] dark:[--tint:var(--color-cyan-400)]" },
  mathematiques: { text: "text-violet-700 dark:text-violet-400", bar: "bg-violet-700 dark:bg-violet-400", tint: "[--tint:var(--color-violet-700)] dark:[--tint:var(--color-violet-400)]" },
  sii: { text: "text-[#b45309] dark:text-amber-400", bar: "bg-amber-500 dark:bg-amber-400", tint: "[--tint:#c2570c] dark:[--tint:var(--color-orange-400)]" },
  informatique: { text: "text-green-700 dark:text-green-400", bar: "bg-green-700 dark:bg-green-400", tint: "[--tint:var(--color-green-700)] dark:[--tint:var(--color-green-400)]" },
  "francais-philosophie": { text: "text-pink-700 dark:text-pink-400", bar: "bg-pink-500 dark:bg-pink-400", tint: "[--tint:var(--color-pink-600)] dark:[--tint:var(--color-pink-400)]" },
  anglais: { text: "text-[#45556c] dark:text-slate-300", bar: "bg-slate-600 dark:bg-slate-300", tint: "[--tint:var(--color-slate-600)] dark:[--tint:var(--color-slate-300)]" },
};

/** La même couleur, assez foncée pour rester lisible sur papier, même en noir et blanc. */
const SUBJECT_INK: Record<SubjectId, string> = {
  "physique-chimie": "#0e7490",
  mathematiques: "#6d28d9",
  sii: "#b45309",
  informatique: "#15803d",
  "francais-philosophie": "#be185d",
  anglais: "#475569",
};
export const subjectInk = (id: string) => SUBJECT_INK[id as SubjectId] ?? SUBJECT_INK.anglais;

export const subjectStyle = (id: string) => SUBJECT_STYLE[id as SubjectId] ?? SUBJECT_STYLE.anglais;
