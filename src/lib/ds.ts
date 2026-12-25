/** Une ligne du barème : une question, ou une partie entière si les questions n'ont pas de points. */
export interface DsItem {
  label: string;
  max: number;
}

const points = (text: string) => Number(text.replace(",", "."));

/** Barème d'un devoir, lu dans ds.mdx. Le total doit faire 20, sinon la construction du site s'arrête. */
export function readDsScale(mdx: string, name: string): DsItem[] {
  const subject = mdx.replace(/<DsSolution[\s\S]*?<\/DsSolution>/g, "");
  const questions: DsItem[] = [];
  const parts: DsItem[] = [];
  let part = "";
  for (const line of subject.split("\n")) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      part = heading[1].split(/\s+[—–:]\s+|\s*\(/)[0].trim();
      const value = heading[1].match(/\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)\s*$/i);
      if (value) parts.push({ label: part, max: points(value[1]) });
    }
    const question = line.match(/^\s*(\d+)\.\s+(?:\*\*)?\((\d+(?:[.,]\d+)?)\s*(?:pts?|points?)\)/i);
    if (question) {
      questions.push({ label: `${part ? `${part}, q` : "Q"}uestion ${question[1]}`, max: points(question[2]) });
    }
  }
  const total = (items: DsItem[]) => items.reduce((sum, item) => sum + item.max, 0);
  const scale = [questions, parts].find((items) => Math.abs(total(items) - 20) < 0.01);
  if (!scale) throw new Error(`${name} : le barème ne fait pas 20 (questions ${total(questions)}, parties ${total(parts)})`);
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
