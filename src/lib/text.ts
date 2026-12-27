/** Minuscules sans accents, pour comparer des mots tapés avec ou sans accent. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .replace(/[’`]/g, "'")
    .toLowerCase();
}

/** Identifiant d'ancre à partir d'un titre Markdown (« ## 1. Énergie » devient « 1-energie »). */
export function slugify(value: string): string {
  return (
    normalizeText(value.replace(/\$+/g, " ").replace(/[*_`#]/g, " "))
      .replace(/\\[a-z]+/g, " ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "section"
  );
}

/** Espaces insécables à la française : pas de « : » ni de « ; » seul en début de ligne. */
export function frenchSpaces(value: string): string {
  return value.replace(/ (?=[;:!?»])/g, "\u00a0").replace(/« /g, "«\u00a0").replace(/(\d) (?=%)/g, "$1\u00a0");
}

/**
 * Le navigateur peut couper la ligne entre une formule et la ponctuation qui la touche : un « . » ou une « ) » se
 * retrouve alors seul sur sa ligne. Ce qui correspond à ces motifs est rangé avec la formule (classe « glue »).
 */
export const BEFORE_FORMULA = /[([«]\u00a0?$/;
export const AFTER_FORMULA = /^(?:-\p{L}+|[\u00a0\u202f]?[).,;:?!»\]]+)/u;

/** Mélange de Fisher-Yates, sans modifier le tableau de départ. */
export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Intervalles à la française : dans « ]0, 1] ∪ ]2, 3[ », KaTeX prend le premier crochet pour une
 * fermeture et peut couper la ligne juste après. On précise quel crochet ouvre et lequel ferme.
 */
export function markIntervals(latex: string): string {
  let result = "";
  let rest = latex;
  for (;;) {
    const open = rest.search(/[[\]]/);
    if (open < 0) return result + rest;
    const length = rest.slice(open + 1).search(/[[\]]/);
    if (length < 0) return result + rest;
    const body = rest.slice(open + 1, open + 1 + length);
    const close = rest[open + 1 + length];
    const sized = /\\(left|right|[bB]igg?[lr]?)\s*$/;
    // Racine n-ième « \sqrt[n] » et saut de ligne « \\[8pt] » : les crochets n'entourent pas un intervalle.
    if (/(\\sqrt|\\\\)\s*$/.test(rest.slice(0, open))) {
      result += rest.slice(0, open + length + 2);
      rest = rest.slice(open + length + 2);
      continue;
    }
    const isInterval =
      /[;,]/.test(body.replace(/\{,\}/g, "")) &&
      !/\\left|\\right|&|\\\\/.test(body) &&
      !sized.test(rest.slice(0, open)) &&
      !sized.test(body) &&
      body.split("{").length === body.split("}").length;
    if (isInterval) {
      result += `${rest.slice(0, open)}\\mathopen{${rest[open]}}${body}\\mathclose{${close}}`;
      rest = rest.slice(open + length + 2);
    } else {
      result += rest.slice(0, open + 1);
      rest = rest.slice(open + 1);
    }
  }
}

/** Alterne les listes : A1 B1 C1 A2 B2... Changer de chapitre à chaque question fixe mieux que les enchaîner. */
export function interleave<T>(lists: T[][]): T[] {
  const result: T[] = [];
  for (let i = 0; i < Math.max(0, ...lists.map((list) => list.length)); i++) {
    for (const list of lists) if (i < list.length) result.push(list[i]);
  }
  return result;
}
