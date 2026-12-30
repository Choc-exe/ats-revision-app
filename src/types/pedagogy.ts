export type SubjectId =
  | "physique-chimie"
  | "mathematiques"
  | "sii"
  | "informatique"
  | "francais-philosophie"
  | "anglais";

export interface ChapterMeta {
  id: string;
  number: string;
  title: string;
  /** Titre plus court, pour les cartes et l'accueil. Absent : « title » convient. */
  short?: string;
  semester: 1 | 2;
  /** Sessions du concours concernées, pour un chapitre qui change chaque année. Absent : toutes. */
  sessions?: number[];
}

export interface SubjectMeta {
  id: SubjectId;
  title: string;
  shortTitle: string;
  chapters: ChapterMeta[];
}

export type FlashcardCategory =
  | "Formule Critique"
  | "Théorème"
  | "Définition"
  | "Méthode"
  | "Piège Classique";

/** Une carte de flashcards.json. Textes en Markdown simple avec formules entre $...$ */
export interface FlashcardItem {
  id: string;
  category: FlashcardCategory;
  front: string;
  back: string;
  /** Formule à encadrer (LaTeX, avec ou sans $). */
  formula?: string;
  tip?: string;
  /** Remplis seulement quand le paquet mélange plusieurs chapitres. */
  subjectId?: string;
  chapterId?: string;
}

export type QcmDifficulty = "Application directe" | "Calculatoire" | "Intermédiaire" | "Type Concours";

/** Texte à lire avant de répondre, en anglais. « __mots__ » est souligné, « [12] » est le trou numéro 12. */
export interface ReadingContext {
  title: string;
  text: string;
  /** Texte à trous, sens des mots soulignés, ou compréhension (si rien n'est donné). */
  kind?: "cloze" | "words" | "reading";
  /** Trou sur lequel porte la question. */
  blank?: number;
}

/** Une question de qcm.json. « correct » est la position de la bonne réponse, à partir de 0. */
export interface QcmSource {
  id: string;
  difficulty: QcmDifficulty;
  /** Point de langue testé (anglais) : voir LANGUAGE_POINTS dans src/lib/english.ts. */
  point?: string;
  question: string;
  options: string[];
  correct: number;
  /** Corrigé. [[A]] désigne le premier choix du fichier : le site affiche la lettre après mélange. */
  steps: string[];
  keyFormula?: string;
  trap?: string;
  /** Graphique ou schéma à lire pour répondre. « alt » décrit ce qu'on y voit, sans donner la réponse. */
  image?: { src: string; alt: string; width: number; height: number };
  /** Texte à lire avant de répondre (articles d'anglais). */
  context?: ReadingContext;
  /** Même point dans un vrai sujet du concours : « 2026-43 » pour la question 43 de 2026. */
  official?: string[];
}

export interface QcmOption {
  letter: string;
  text: string;
  isCorrect: boolean;
}

/** Question prête à afficher : choix mélangés, lettres du corrigé mises à jour. */
export interface QcmQuestion extends Omit<QcmSource, "options" | "correct"> {
  options: QcmOption[];
  source: QcmSource;
}

/** Question accompagnée de son chapitre (test chronométré, carnet d'erreurs). */
export interface QcmBankItem {
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  question: QcmSource;
}

export interface SearchEntry {
  id: string;
  type: "Cours" | "Fiche" | "Exercices" | "DS" | "Khôlle" | "Flashcard" | "QCM" | "Page";
  subjectTitle: string;
  chapterTitle: string;
  title: string;
  text: string;
  href: string;
}
