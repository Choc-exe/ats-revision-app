import { AFTER_FORMULA, BEFORE_FORMULA } from "@/lib/text";

/**
 * Longues formules sur un petit écran. KaTeX accepte un retour à la ligne après chaque « + » ou « = »,
 * même au milieu d'une parenthèse. On range donc la formule en deux niveaux qui restent entiers si possible :
 * d'abord les groupes séparés par un grand espace (\quad), puis, dans un groupe trop long,
 * les morceaux qui commencent devant une relation (=, ≤, ⇔).
 * Quand la formule tient sur une ligne, rien ne change.
 */
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const RELATIONS = new Set(["=", "≤", "≥", "≈", "≡", "∼", "⟺", "⟹", "⇔", "⇒"]);

const classesOf = (node: HastNode): string[] => {
  const value = node.properties?.className;
  return Array.isArray(value) ? value.map(String) : typeof value === "string" ? value.split(" ") : [];
};
const has = (node: HastNode, name: string) => classesOf(node).includes(name);
const textOf = (node: HastNode): string => node.value ?? (node.children ?? []).map(textOf).join("");
const isWideSpace = (node: HastNode) =>
  has(node, "mspace") && /margin-right:\s*(?:1|2)em/.test(String(node.properties?.style ?? ""));

function splitFormula(html: HastNode) {
  const bases = html.children ?? [];
  // Une formule numérotée ou déjà découpée à la main reste telle quelle.
  if (bases.length === 0 || !bases.every((base) => has(base, "katex-base"))) return;

  const groups: HastNode[][][] = [[[]]];
  const lastGroup = () => groups[groups.length - 1];
  const lastPart = () => lastGroup()[lastGroup().length - 1];
  for (const base of bases) {
    const [strut, ...items] = base.children ?? [];
    let kept: HastNode[] = [];
    const flush = () => {
      if (kept.length > 0) lastPart().push({ ...base, children: [structuredClone(strut), ...kept] });
      kept = [];
    };
    for (const item of items) {
      const started = kept.length > 0 || lastPart().length > 0;
      if (started && has(item, "mrel") && RELATIONS.has(textOf(item).trim())) {
        flush();
        lastGroup().push([]);
      }
      kept.push(item);
      if (isWideSpace(item)) {
        flush();
        groups.push([[]]);
      }
    }
    flush();
  }
  const wrap = (name: string, children: HastNode[]): HastNode => ({
    type: "element",
    tagName: "span",
    properties: { className: [name] },
    children,
  });
  html.children = groups
    .map((parts) => parts.filter((part) => part.length > 0).map((part) => wrap("formula-part", part)))
    .filter((parts) => parts.length > 0)
    .map((parts) => wrap("formula-group", parts));
}

const text = (value: string): HastNode => ({ type: "text", value });

/** Dans un ensemble insécable, la ligne ne peut plus se couper qu'aux <wbr> placés entre les morceaux de la formule. */
function allowBreaks(formula: HastNode) {
  const html = formula.children?.find((child) => has(child, "katex-html"));
  if (!html?.children) return;
  html.children = html.children.flatMap((base, index) =>
    index === 0 ? [base] : [{ type: "element", tagName: "wbr", properties: {}, children: [] }, base]
  );
}

/** Range la ponctuation avec la formule qu'elle touche, pour qu'elle ne passe pas seule à la ligne. */
function gluePunctuation(parent: HastNode) {
  const children = parent.children ?? [];
  for (let i = 0; i < children.length; i++) {
    if (!has(children[i], "katex")) continue;
    const previous = children[i - 1];
    const next = children[i + 1];
    const before = previous?.type === "text" ? (previous.value?.match(BEFORE_FORMULA)?.[0] ?? "") : "";
    const after = next?.type === "text" ? (next.value?.match(AFTER_FORMULA)?.[0] ?? "") : "";
    if (!before && !after) continue;
    if (before) previous.value = previous.value!.slice(0, -before.length);
    if (after) next.value = next.value!.slice(after.length);
    allowBreaks(children[i]);
    children[i] = {
      type: "element",
      tagName: "span",
      properties: { className: ["glue"] },
      children: [...(before ? [text(before)] : []), children[i], ...(after ? [text(after)] : [])],
    };
  }
}

/** Une formule plus courte que cela reste sur une seule ligne à l'impression (« g = 4π²/a » coupé après « = »). */
const SHORT_FORMULA = 24;

export function rehypeFormulaLines() {
  const visit = (node: HastNode, display: boolean) => {
    const inside = display || has(node, "katex-display");
    if (inside && has(node, "katex-html")) return splitFormula(node);
    if (has(node, "katex-html") && textOf(node).length < SHORT_FORMULA) {
      node.properties = { ...node.properties, className: [...classesOf(node), "formula-short"] };
    }
    node.children?.forEach((child) => visit(child, inside));
    if (!inside) gluePunctuation(node);
  };
  return (tree: HastNode) => visit(tree, false);
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeHtml = (value: string) => value.replace(/[&<>"]/g, (character) => ESCAPES[character]);
const ATTRIBUTES: Record<string, string> = { className: "class", ariaHidden: "aria-hidden" };

function toHtml(node: HastNode): string {
  if (node.type === "text") return escapeHtml(node.value ?? "");
  const attributes = Object.entries(node.properties ?? {})
    .map(([name, value]) => ` ${ATTRIBUTES[name] ?? name}="${escapeHtml(Array.isArray(value) ? value.join(" ") : String(value))}"`)
    .join("");
  const start = `<${node.tagName}${attributes}>`;
  return node.tagName === "wbr" ? start : `${start}${(node.children ?? []).map(toHtml).join("")}</${node.tagName}>`;
}

/**
 * Écrit chaque formule d'un seul bloc (composant « Formula » de MdxViewer.tsx) au lieu d'un élément React par symbole.
 * La page affichée est la même, mais le site se construit bien plus vite et le téléphone a moins de calculs à faire.
 */
export function rehypeFormulaHtml() {
  const attribute = (name: string, value: string) => ({ type: "mdxJsxAttribute", name, value });
  const visit = (node: HastNode) => {
    node.children = node.children?.map((child) => {
      if (!has(child, "katex") && !has(child, "katex-display")) {
        visit(child);
        return child;
      }
      return {
        type: "mdxJsxTextElement",
        name: "Formula",
        attributes: [
          attribute("className", classesOf(child).join(" ")),
          attribute("html", (child.children ?? []).map(toHtml).join("")),
          attribute("text", textOf(child)),
        ],
        children: [],
      };
    });
  };
  return visit;
}
