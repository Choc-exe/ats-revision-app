/** Une ligne du barème : une question, ou une partie entière si les questions n'ont pas de points. */
export interface DsItem {
  label: string;
  /** Partie du sujet où se trouve la question. */
  part: string;
  max: number;
}

const points = (text: string) => Number(text.replace(",", "."));

/**
 * Barème d'un devoir, lu dans ds.mdx. Comme sur une vraie copie, il compte plus de 20 points ; la note est ramenée à 20.
 * Une partie sans points par question (résumé, QCM) forme une seule ligne, notée d'un coup.
 * Le total doit être celui annoncé en tête du fichier (« points: 80 »), sinon la construction du site s'arrête.
 */
export function readDsScale(mdx: string, name: string, total = 20): DsItem[] {
  const subject = mdx.replace(/<DsSolution[\s\S]*?<\/DsSolution>/g, "");
  const questions: DsItem[] = [];
  const parts: DsItem[] = [];
  let part = "";
  for (const line of subject.split("\n")) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      part = heading[1].replace(/\s*\([^()]*\)$/, "").trim();
      const value = heading[1].match(/\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*$/i);
      if (value) parts.push({ label: part, part, max: points(value[1]) });
    }
    const question = line.match(/^\s*(\d+)\.\s+(?:\*\*)?\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)/i);
    if (question) questions.push({ label: `Question ${question[1]}`, part, max: points(question[2]) });
  }
  const sum = (items: DsItem[]) => items.reduce((value, item) => value + item.max, 0);
  const mixed = parts.flatMap((item) => {
    const own = questions.filter((question) => question.part === item.part);
    return own.length > 0 ? own : [item];
  });
  const scale = [questions, mixed].find((items) => Math.abs(sum(items) - total) < 0.01);
  if (!scale) throw new Error(`${name} : le barème ne fait pas ${total} (questions ${sum(questions)}, parties ${sum(mixed)})`);
  return scale;
}

/** « 1h30 », « 4h » ou « 45min » en minutes. */
export function durationMinutes(text: string): number {
  const match = text.replace(/\s/g, "").match(/^(?:(\d+)h)?(\d+)?(?:min)?$/);
  return match ? Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0) : 90;
}

/** « 1 h 30 », « 4 h » ou « 45 min ». */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

export const formatScore = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");
