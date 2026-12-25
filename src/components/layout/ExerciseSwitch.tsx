import Link from "next/link";

interface ExerciseSwitchProps {
  base: string;
  active: "exercices" | "ds";
  hasExercises: boolean;
  hasDs: boolean;
}

/** Bascule entre les exercices progressifs et le devoir surveillé du chapitre. */
export default function ExerciseSwitch({ base, active, hasExercises, hasDs }: ExerciseSwitchProps) {
  if (!hasExercises || !hasDs) return null;
  const items = [
    { id: "exercices", label: "Exercices" },
    { id: "ds", label: "Devoir surveillé" },
  ];
  return (
    <div className="no-print flex gap-2" role="tablist" aria-label="Type d'exercices">
      {items.map((item) => (
        <Link
          key={item.id}
          href={`${base}/${item.id}`}
          role="tab"
          aria-selected={active === item.id}
          className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
            active === item.id
              ? "bg-blue-600 border-blue-600 text-white"
              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500"
          }`}
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}
