import React from "react";
import { BookmarkCheck } from "lucide-react";
import { extractText } from "./extract-text";
import MathText from "./MathText";

interface CriticalFormulaProps {
  title?: string;
  children: React.ReactNode;
}

/** Nombre de caractères au-delà duquel l'encadré prend plus d'un tiers de feuille : il peut alors être coupé en deux. */
const LONG_BOX = 1300;

export default function CriticalFormula({
  title = "À connaître absolument",
  children,
}: CriticalFormulaProps) {
  return (
    <div className={`${extractText(children).length > LONG_BOX ? "print-split " : ""}print-keep-together my-6 rounded-xl border border-red-200/90 dark:border-red-900/60 border-l-4 border-l-red-600 dark:border-l-red-500 bg-red-50/40 dark:bg-red-950/25 p-4 sm:p-5`}>
      <div className="flex items-center gap-2 text-red-800 dark:text-red-300 font-bold text-base mb-2">
        <BookmarkCheck className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
        <MathText text={title} />
      </div>
      <div className="text-slate-800 dark:text-slate-200 text-[0.95em] leading-relaxed space-y-2 [&>*:last-child]:mb-0">
        {children}
      </div>
    </div>
  );
}