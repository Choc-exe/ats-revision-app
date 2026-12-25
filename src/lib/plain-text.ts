/** Texte simple d'un passage MDX, pour la recherche. Les formules sont gardées, sans leur syntaxe. */
export function toPlainText(mdx: string): string {
  return mdx
    .replace(/```[a-z]*\n?/g, " ")
    .replace(/<SchemaPlaceholder[\s\S]*?\/>/g, " ")
    .replace(/<[^>]+?title="([^"]*)"[^>]*>/g, " $1 ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\\(?:text|mathrm|mathbb|mathcal|vec|overrightarrow|frac|dfrac|sqrt|left|right|begin|end|quad|qquad)\b/g, " ")
    .replace(/\\([a-zA-Z]+)/g, " $1 ")
    .replace(/[$*_`#|{}\\&^]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
