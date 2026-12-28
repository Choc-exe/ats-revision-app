/**
 * Mots de cours que la reconnaissance confond avec des mots courants. Chaque règle demande le mot qui précède
 * (« théorème de… », « marge de… ») : le reste du texte ne change pas.
 */
const FIXES: [RegExp, string][] = [
  [/\b(théorème|théorèmes) de (?:rôle|role|rol|rolls?)(?![\p{L}])/giu, "$1 de Rolle"],
  [/\b(théorème|conditions?) de diri[ck]\p{L}*/giu, "$1 de Dirichlet"],
  [/\b(théorème|relation|équation) de ber[nm]\p{L}*l+i(?![\p{L}])/giu, "$1 de Bernoulli"],
  [/\b(théorème|modèle|générateur) de t\p{L}*ven(?:in|ait|aient|ant)(?![\p{L}])/giu, "$1 de Thévenin"],
  [/\bthéorème de mil\p{L}*/giu, "théorème de Millman"],
  [/\b(théorème|critère|condition) de (?:ch?anon|chamon|chaîne on|shanon)(?![\p{L}])/giu, "$1 de Shannon"],
  [/\b(série|séries|critère|règle|somme|sommes) de (?:remans?|r[ei]{1,2}man+\p{L}*)/giu, "$1 de Riemann"],
  [/\b(critère|règle|théorème) de d['’]?al[ae]mb\p{L}*/giu, "$1 de d'Alembert"],
  [/\b(loi|série|séries|coefficients?|transformée|développement) de fourr?iers?(?![\p{L}])/giu, "$1 de Fourier"],
  [/\b(formule|égalité|théorème) de parceval/giu, "$1 de Parseval"],
  [/\bformules? de (?:mort|moir\p{L}*)(?![\p{L}])/giu, "formule de Moivre"],
  [/\b(formule|formules|méthode|schéma) (?:de lait|de l'air|d['’]heure|deux lères?)(?![\p{L}])/giu, "$1 d'Euler"],
  [/\brelation de chasses?(?: là)?(?![\p{L}])/giu, "relation de Chasles"],
  [/\b(loi|transformée|force|domaine) de la place(?![\p{L}])/giu, "$1 de Laplace"],
  [/\bloi de (?:farad\p{L}*|fardet|fad)(?![\p{L}])/giu, "loi de Faraday"],
  [/\bloi de (?:led|lens|lance|l['’]enz|l['’]anse)(?![\p{L}])/giu, "loi de Lenz"],
  [/\bforce de (?:laurence|laurents?|lorenz?|laurens)(?![\p{L}])/giu, "force de Lorentz"],
  [/\bnombre de (?:ren\p{L}+|reynol\p{L}*)/giu, "nombre de Reynolds"],
  [/\bdiagrammes? de (?:baude|bande|bodes?)(?![\p{L}])/giu, "diagramme de Bode"],
  [/\bmarge de (?:fa|fin|face)(?![\p{L}])/giu, "marge de phase"],
  [/\blogarithme n['’]est pas rien/giu, "logarithme népérien"],
  [/\bpoint d['’]infections?/giu, "point d'inflexion"],
  [/\b(intègre|intégration|intégrations|intégrer|intégrant)((?: \p{L}+){0,2}) par part(?:ie|is|i)(?![\p{L}])/giu, "$1$2 par parties"],
  [/\bfonction (\p{L}) est pair(?![\p{L}])/giu, "fonction $1 est paire"],
  [/\bfonction et père(?![\p{L}])/giu, "fonction est paire"],
  [/(?<![\p{L}])t[êeé]tas?(?![\p{L}])/giu, "thêta"],
  [/\bkilo(?:s? |-)?h?ert\p{L}*/giu, "kilohertz"],
  [/\bm[ée]ga(?:s? |-)?h?ert\p{L}*/giu, "mégahertz"],
  [/\bradi[ae]nts? par seconde/giu, "radians par seconde"],
  [/\bnewt(?:ens|ones?)(?![\p{L}])/giu, "newtons"],
  [/\bcourant continue(?![\p{L}])/giu, "courant continu"],
  [/\bpourcents?(?![\p{L}])/giu, "pour cent"],
  [/\bboucle fort(?![\p{L}])/giu, "boucle for"],
  [/\bboucle (?:ou elle|ouaille|wall|will|well)(?![\p{L}])/giu, "boucle while"],
];

/** Texte reconnu, avec les mots de cours corrigés et des apostrophes droites, comme au clavier. */
export function fixWords(text: string): string {
  return FIXES.reduce((fixed, [wrong, right]) => fixed.replace(wrong, right), text).replaceAll("’", "'");
}

/** Ajoute une phrase dite à la suite de la réponse, sur une nouvelle ligne. */
export function addPhrase(answer: string | undefined, phrase: string): string {
  // Majuscule au premier mot, sauf pour une lettre seule : « x plus 1 » ne devient pas « X plus 1 ».
  const line = phrase.trim().replace(/^\p{L}(?=\p{L})/u, (letter) => letter.toUpperCase());
  const before = answer?.trimEnd();
  return before ? `${before}\n${line}` : line;
}

const NEXT =
  /(?:(?:\b(?:je|on|nous|i|we|let's)\s+)?(?:(?:vais|va|allons|peux|peut|will|can)\s+)?\b(pass|mov|go)\S*\s+(?:\S+\s+)?(?:à|to)\s+)?(\b(?:la|the)\s+)?\b(?:questions? suivantes?|next questions?)\b[\s.,!]*/gi;

/**
 * Coupe ce qui est dit à chaque « question suivante ». Dit au milieu d'une phrase, comme dans
 * « on le verra à la question suivante », ce n'est pas une demande : rien n'est coupé.
 */
export function splitAtNext(text: string): string[] {
  const parts = [""];
  let from = 0;
  for (const match of text.matchAll(NEXT)) {
    const [whole, verb, article] = match;
    if (article && !verb) continue;
    parts[parts.length - 1] = text.slice(from, match.index);
    parts.push("");
    from = match.index + whole.length;
  }
  parts[parts.length - 1] = text.slice(from);
  return parts.map((part) => part.trim());
}
