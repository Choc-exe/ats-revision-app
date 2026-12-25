import { frenchSpaces, markIntervals, slugify } from "@/lib/text";

interface MdastNode {
  type: string;
  children?: MdastNode[];
  position?: { start: { offset?: number }; end: { offset?: number } };
  value?: string;
  data?: { hProperties?: Record<string, unknown>; hChildren?: { value?: string }[] };
}

/** Typographie française : espaces insécables dans le texte, crochets des intervalles dans les formules. */
export function remarkFrench() {
  const visit = (node: MdastNode) => {
    if (node.type === "text" && node.value) node.value = frenchSpaces(node.value);
    if ((node.type === "math" || node.type === "inlineMath") && node.value) {
      node.value = markIntervals(node.value);
      // Formule sur sa ligne : le texte est rangé un niveau plus bas (<pre><code>).
      const mark = (child: { value?: string; children?: { value?: string }[] }) => {
        if (child.value) child.value = markIntervals(child.value);
        child.children?.forEach(mark);
      };
      node.data?.hChildren?.forEach(mark);
    }
    node.children?.forEach(visit);
  };
  return visit;
}

/** Donne à chaque titre un identifiant, pour le sommaire, la recherche et les liens directs. */
export function remarkHeadingIds() {
  return (tree: MdastNode, file: { value: unknown }) => {
    const source = String(file.value);
    const next = createSlugger();
    const visit = (node: MdastNode) => {
      if (node.type === "heading" && node.position) {
        const raw = source.slice(node.position.start.offset, node.position.end.offset);
        if (/^#{2,3}\s/.test(raw)) {
          node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: next(raw) } };
        }
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

/** Les titres répétés reçoivent un numéro : « methode », « methode-2 »... */
export function createSlugger() {
  const seen = new Map<string, number>();
  return (title: string) => {
    const base = slugify(title);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}
