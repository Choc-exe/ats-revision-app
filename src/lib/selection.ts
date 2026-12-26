/** Lecture du texte surligné dans une page de chapitre, avec les formules en LaTeX. */

/** Zone où l'on peut surligner : le contenu du chapitre, sans les menus. */
export const SOURCE_ATTRIBUTE = "data-ai-source";

const MIN_LENGTH = 3;
/** Au-delà, seul le début du passage est gardé, et l'élève est prévenu. */
const MAX_LENGTH = 3000;

export interface Passage {
  text: string;
  /** Titre de la partie du cours où se trouve le passage. */
  section: string | null;
  cut: boolean;
}

const BLOCKS = "p,div,li,h1,h2,h3,h4,h5,h6,blockquote,pre,tr,section,article";

/** Texte d'un morceau de page : une formule redevient $...$, un bloc commence à la ligne. */
function readText(fragment: DocumentFragment): string {
  fragment.querySelectorAll("script, style, .sr-only").forEach((el) => el.remove());
  fragment.querySelectorAll(".katex").forEach((formula) => {
    const latex = formula.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim();
    const mark = formula.closest(".katex-display") ? "$$" : "$";
    formula.replaceWith(document.createTextNode(latex ? `${mark}${latex}${mark}` : ""));
  });

  let text = "";
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) text += (node.textContent ?? "").replace(/\s*\n\s*/g, " ");
    if (!(node instanceof Element)) return;
    const isBlock = node.matches(BLOCKS);
    if (node.tagName === "BR" || isBlock) text += "\n";
    node.childNodes.forEach(walk);
    if (isBlock) text += "\n";
    else if (node.matches("td,th")) text += " ";
  };
  fragment.childNodes.forEach(walk);
  return text.replace(/[ \t\u00a0\u202f]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
}

/** Titre lisible, même s'il contient une formule. */
export function readHeading(heading: Element): string {
  const range = document.createRange();
  range.selectNodeContents(heading);
  return readText(range.cloneContents()).replace(/\n/g, " ");
}

export const getSource = () => document.querySelector(`[${SOURCE_ATTRIBUTE}]`);

/** Zone surlignée, élargie aux formules et aux mots entiers. */
export function getSelectedRange(): Range | null {
  const selection = window.getSelection();
  const source = getSource();
  if (!source || !selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0).cloneRange();
  if (!source.contains(range.commonAncestorContainer)) return null;

  const formulaAt = (node: Node) => {
    const element = node instanceof Element ? node : node.parentElement;
    return element?.closest(".katex-display") ?? element?.closest(".katex");
  };
  const first = formulaAt(range.startContainer);
  const last = formulaAt(range.endContainer);
  if (first) range.setStartBefore(first);
  if (last) range.setEndAfter(last);

  const isLetter = (letter: string | undefined) => letter !== undefined && /[\p{L}\p{N}]/u.test(letter);
  const { startContainer, endContainer } = range;
  if (startContainer instanceof Text && isLetter(startContainer.data[range.startOffset])) {
    let start = range.startOffset;
    while (isLetter(startContainer.data[start - 1])) start--;
    range.setStart(startContainer, start);
  }
  if (endContainer instanceof Text && isLetter(endContainer.data[range.endOffset - 1])) {
    let end = range.endOffset;
    while (isLetter(endContainer.data[end])) end++;
    range.setEnd(endContainer, end);
  }
  return range;
}

export function readPassage(range: Range): Passage | null {
  const full = readText(range.cloneContents());
  if (full.length < MIN_LENGTH) return null;

  let section: string | null = null;
  for (const heading of getSource()?.querySelectorAll("h2, h3") ?? []) {
    // Le dernier titre placé avant le début du passage.
    if (range.comparePoint(heading, 0) >= 0) break;
    section = readHeading(heading);
  }

  const cut = full.length > MAX_LENGTH;
  let text = full;
  if (cut) {
    text = full.slice(0, MAX_LENGTH);
    // Coupe à la fin d'une ligne ou d'un mot, sans laisser une formule ouverte.
    text = text.slice(0, Math.max(text.lastIndexOf("\n"), text.lastIndexOf(" ")));
    if ((text.match(/\$/g)?.length ?? 0) % 2) text = text.slice(0, text.lastIndexOf("$"));
    text = `${text.trim()} […]`;
  }
  return { text, section, cut };
}
