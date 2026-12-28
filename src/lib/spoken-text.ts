/** Ajoute une phrase dite à la suite des autres, une par ligne. */
export function addPhrase(said: string | undefined, phrase: string): string {
  // Majuscule au premier mot, sauf pour une lettre seule : « x plus 1 » ne devient pas « X plus 1 ».
  const line = phrase.trim().replace(/^\p{L}(?=\p{L})/u, (letter) => letter.toUpperCase());
  return said ? `${said}\n${line}` : line;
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
