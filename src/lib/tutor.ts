import type { MistakeRecord } from "@/lib/srs-storage";
import type { QcmQuestion } from "@/types/pedagogy";

/**
 * Messages préparés pour une IA. Ils contiennent ce qui manque à une question posée au hasard :
 * le cours du site, le niveau de l'élève, ses erreurs, et des règles qui l'obligent à chercher.
 */
export type TutorMode = "quiz" | "explain" | "hint" | "grade" | "oral" | "mistakes";

export const TUTOR_MODES: { id: TutorMode; label: string; hint: string; instruction: string }[] = [
  {
    id: "quiz",
    label: "Interroge-moi",
    hint: "Une question à la fois, de plus en plus dure",
    instruction:
      "Interroge-moi sur ce chapitre. Pose 8 questions courtes, une par une, en attendant ma réponse à chaque fois. Commence facile. Augmente la difficulté quand je réussis, baisse-la quand je me trompe. Mélange définitions, formules, calculs et pièges. À la fin, donne ma note sur 8, mes 3 points faibles et ce que je dois relire.",
  },
  {
    id: "explain",
    label: "Explique-moi",
    hint: "Une notion que tu n'as pas comprise",
    instruction:
      "Explique-moi cette notion en 10 lignes au maximum : d'abord l'idée avec un exemple concret, puis la formule et le sens de chaque terme. Ensuite, demande-moi de te la réexpliquer avec mes mots et corrige ce qui est faux ou oublié.",
  },
  {
    id: "hint",
    label: "Aide sans la réponse",
    hint: "Tu bloques sur un exercice",
    instruction:
      "Je bloque sur un exercice. Demande-moi d'abord ce que j'ai déjà essayé. Donne ensuite un seul indice, le plus petit possible, puis attends. Donne un indice plus précis seulement si je bloque encore. Ne rédige la solution que si j'écris « solution ».",
  },
  {
    id: "grade",
    label: "Corrige ma copie",
    hint: "Texte ou photo de ta rédaction",
    instruction:
      "Corrige ma réponse comme un correcteur du concours. Recopie d'abord ce que tu lis si c'est une photo, pour que je vérifie. Puis, étape par étape : juste, faux ou mal justifié. Ne corrige pas à ma place la première erreur : montre la ligne et laisse-moi la reprendre. Termine par une note, avec les points perdus et leur raison.",
  },
  {
    id: "oral",
    label: "Fais-moi passer une khôlle",
    hint: "Comme à l'oral, 20 minutes",
    instruction:
      "Fais-moi passer un oral de 20 minutes. Donne un exercice de niveau concours en 3 ou 4 questions. Je réponds question par question. Relance-moi comme un examinateur : « pourquoi ? », « sous quelle hypothèse ? », « quel est l'ordre de grandeur ? ». Ne valide pas une réponse sans justification. Termine par une note sur 20 et deux conseils.",
  },
  {
    id: "mistakes",
    label: "Reprends mes erreurs",
    hint: "À partir de ton carnet",
    instruction:
      "Voici plus bas mes erreurs dans ce chapitre. Cherche ce qu'elles ont en commun et dis-le en une phrase. Puis fais-moi refaire, une par une, une question du même type avec d'autres valeurs, jusqu'à deux réussites de suite pour chaque erreur.",
  },
];

const SUBJECT_RULES: Record<string, string> = {
  "physique-chimie": "Conventions françaises, unités SI, vérification de l'homogénéité. Pas de calculatrice : choisis des valeurs simples.",
  mathematiques: "Hypothèses des théorèmes énoncées, rédaction complète. Pas de calculatrice : choisis des valeurs simples.",
  sii: "Notations de SII en France : p pour Laplace, torseurs écrits en un point. Pas de calculatrice : choisis des valeurs simples.",
  informatique:
    "Python du programme ATS : pas de récursivité, de numpy, de listes par compréhension, de tranches, de [0] * n ni de .pop().",
  "francais-philosophie":
    "Format du concours : résumé de 120 mots à 10 % près, puis dissertation sur une citation du texte. N'invente jamais une citation : si tu n'es pas sûr des mots exacts, dis-le.",
  anglais: "Parle-moi en anglais simple, mais explique les règles et mes fautes en français.",
};

export interface TutorContext {
  subjectId: string;
  subjectTitle: string;
  chapterTitle: string;
  /** De 0 à 100, ou null si le chapitre n'est pas commencé. */
  level: number | null;
  mistakes: MistakeRecord[];
  course: string;
}

const rules = (subjectId: string) =>
  [
    "Règles à suivre pendant toute la conversation :",
    "1. Une seule question à la fois, puis attends ma réponse.",
    "2. Fais-moi chercher. Si je me trompe, montre où, donne un indice et laisse-moi réessayer. Donne la réponse après deux essais.",
    "3. Appuie-toi sur le cours fourni : mêmes notations, rien hors programme. Si une information n'y est pas, dis-le.",
    "4. Refais chaque calcul avant de l'écrire. Si tu n'es pas sûr, dis-le au lieu d'inventer.",
    `5. ${subjectId === "anglais" ? "Fais" : "Réponds en français et fais"} des phrases courtes. Pas de compliments automatiques.`,
    `6. ${SUBJECT_RULES[subjectId] ?? "Reste au niveau du concours ATS."}`,
  ].join("\n");

const intro = (subjectTitle: string) =>
  `Tu es mon professeur particulier de ${subjectTitle}. Je suis en prépa ATS ingénierie industrielle et je prépare le concours ATS.`;

export function tutorPrompt(mode: TutorMode, note: string, context: TutorContext): string {
  const { instruction } = TUTOR_MODES.find((item) => item.id === mode)!;
  const parts = [
    intro(context.subjectTitle),
    `Chapitre : ${context.chapterTitle}.`,
    `Ce que je te demande : ${instruction}`,
  ];
  if (note.trim()) parts.push(`Ma question ou ma réponse :\n${note.trim()}`);
  parts.push(rules(context.subjectId));
  if (context.level !== null) parts.push(`Mon niveau estimé dans ce chapitre : ${context.level} sur 100.`);
  if (context.mistakes.length > 0) {
    parts.push(
      `Mes erreurs récentes dans ce chapitre :\n${context.mistakes
        .slice(0, 6)
        .map((m) => `- Question : ${m.questionText}\n  Bonne réponse : ${m.correctAnswerText}`)
        .join("\n")}`
    );
  }
  if (context.course) parts.push(`Cours du chapitre :\n"""\n${context.course}\n"""`);
  return parts.join("\n\n");
}

/** Après une mauvaise réponse à un QCM. */
export function questionPrompt(question: QcmQuestion, selected: string | null): string {
  const chosen = question.options.find((option) => option.letter === selected);
  const right = question.options.find((option) => option.isCorrect);
  return [
    "Je suis en prépa ATS ingénierie industrielle et je me suis trompé à cette question. Aide-moi à comprendre pourquoi.",
    ...(question.context ? [`Texte :\n${question.context.text}`] : []),
    `Question : ${question.question}\n${question.options.map((option) => `${option.letter}. ${option.text}`).join("\n")}`,
    `Ma réponse : ${chosen ? `${chosen.letter}. ${chosen.text}` : "je n'ai pas su répondre"}\nBonne réponse : ${right?.letter}. ${right?.text}`,
    `Corrigé du site : ${question.steps.join(" ")}`,
    [
      "Ce que je te demande :",
      "1. Dis en deux phrases quel raisonnement a pu me conduire à ma réponse, et pourquoi il est faux.",
      "2. Donne la règle à retenir.",
      "3. Pose-moi ensuite une question du même type avec d'autres valeurs, et attends ma réponse avant de corriger.",
      "Pas de calculatrice. Refais chaque calcul avant de l'écrire. Si le corrigé du site te semble faux, dis-le.",
    ].join("\n"),
  ].join("\n\n");
}

/** Correction d'un devoir rédigé sur papier, avec le barème et le corrigé du site. */
export function homeworkPrompt(subjectTitle: string, title: string, text: string): string {
  return [
    `Tu es correcteur du concours ATS en ${subjectTitle}. Je t'envoie les photos de ma copie pour le devoir « ${title} ».`,
    [
      "Ce que je te demande :",
      "1. Recopie d'abord ce que tu lis sur ma copie, pour que je corrige tes erreurs de lecture. Attends mon accord.",
      "2. Note ensuite chaque question avec le barème du sujet. Une méthode juste avec une erreur de calcul garde une partie des points. Accepte une méthode différente du corrigé si elle est juste.",
      "3. Pour chaque point perdu, cite ma ligne et dis pourquoi en une phrase.",
      "4. Termine par un tableau : question, points obtenus, points possibles, puis le total sur 20 et mes 3 priorités.",
      "Sois exact et sévère sur les justifications et les unités. N'invente pas ce que tu n'arrives pas à lire.",
    ].join("\n"),
    `Sujet et corrigé :\n"""\n${text}\n"""`,
    "Si je n'ai pas encore joint ma copie, demande-la-moi.",
  ].join("\n\n");
}

/** Fin de séance : reprendre les questions ratées, toutes matières mélangées. */
export function sessionPrompt(errors: { chapter: string; question: QcmQuestion }[]): string {
  return [
    "Je suis en prépa ATS ingénierie industrielle. Je viens de finir une séance de révision et voici mes erreurs.",
    errors
      .map(({ chapter, question }, index) => {
        const right = question.options.find((option) => option.isCorrect)?.text;
        return `${index + 1}. ${chapter}\n   Question : ${question.question}\n   Bonne réponse : ${right}\n   Corrigé : ${question.steps.join(" ")}`;
      })
      .join("\n"),
    "Fais-moi retravailler ces erreurs une par une : demande-moi d'abord d'expliquer la bonne réponse avec mes mots, corrige-moi, puis pose une question du même type avec d'autres valeurs. Une seule question à la fois. Pas de calculatrice. Refais chaque calcul avant de l'écrire. Réponds en français, avec des phrases courtes.",
  ].join("\n\n");
}
