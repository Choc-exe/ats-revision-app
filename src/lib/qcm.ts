import type { QcmQuestion, QcmSource } from "@/types/pedagogy";
import { shuffleArray } from "@/lib/text";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * Mélange les choix d'une question et remplace les repères [[A]], [[B]]...
 * du corrigé par la lettre réellement affichée.
 */
export function prepareQuestion(source: QcmSource): QcmQuestion {
  const order = shuffleArray(source.options.map((_, index) => index));
  const letterOf = (originalIndex: number) => LETTERS[order.indexOf(originalIndex)] ?? "?";
  const relabel = (text: string) =>
    text.replace(/\[\[([A-F])\]\]/g, (_, letter: string) => letterOf(LETTERS.indexOf(letter)));

  return {
    id: source.id,
    difficulty: source.difficulty,
    point: source.point,
    question: source.question,
    options: order.map((originalIndex, position) => ({
      letter: LETTERS[position],
      text: source.options[originalIndex],
      isCorrect: originalIndex === source.correct,
    })),
    steps: source.steps.map(relabel),
    keyFormula: source.keyFormula,
    trap: source.trap ? relabel(source.trap) : undefined,
    image: source.image,
    context: source.context,
    official: source.official,
    source,
  };
}

export function correctLetter(question: QcmQuestion): string {
  return question.options.find((option) => option.isCorrect)?.letter ?? "";
}
