/** Les quatre réponses d'une question de QCM, sur 4, 2 ou 1 colonnes selon leur longueur. */
export default function Choix({ a, b, c, d }: Record<"a" | "b" | "c" | "d", string>) {
  const longest = Math.max(a.length, b.length, c.length, d.length);
  const columns =
    longest <= 14
      ? "grid-cols-2 sm:grid-cols-4"
      : longest <= 20
        ? "grid-cols-2 print:grid-cols-4"
        : longest <= 42
          ? "sm:grid-cols-2"
          : "";
  return (
    <span className={`choix -mt-2 mb-1 grid gap-x-4 gap-y-0.5 text-[15px] leading-6 ${columns}`}>
      {[a, b, c, d].map((answer, index) => (
        <span key={answer} className="flex gap-2">
          <span className="font-bold text-slate-900 dark:text-white">{"ABCD"[index]}.</span>
          <span>{answer}</span>
        </span>
      ))}
    </span>
  );
}
