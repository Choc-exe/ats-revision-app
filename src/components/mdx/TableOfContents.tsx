import MathText from "./MathText";

export interface TocItem {
  id: string;
  level: 2 | 3;
  title: string;
}

/** Sommaire cliquable, replié par défaut pour ne pas repousser le cours. */
export default function TableOfContents({ items }: { items: TocItem[] }) {
  if (items.length < 3) return null;
  return (
    <details className="no-print mb-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
      <summary className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer select-none">
        Sommaire ({items.filter((item) => item.level === 2).length} parties)
      </summary>
      <nav aria-label="Sommaire" className="px-4 pb-4">
        <ul className="space-y-1.5 text-sm">
          {items.map((item) => (
            <li key={item.id} className={item.level === 3 ? "pl-4" : ""}>
              <a
                href={`#${item.id}`}
                className={`hover:text-blue-600 dark:hover:text-sky-400 hover:underline ${
                  item.level === 2
                    ? "font-semibold text-slate-800 dark:text-slate-200"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <MathText text={item.title.replace(/\*\*/g, "")} />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
