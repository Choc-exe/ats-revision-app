import React from "react";

export interface Tally {
  right: number;
  wrong: number;
  skipped: number;
}

const SLICES: { key: keyof Tally; label: string; fill: string }[] = [
  { key: "right", label: "Justes", fill: "fill-emerald-600 dark:fill-emerald-500" },
  { key: "wrong", label: "Fausses", fill: "fill-red-600 dark:fill-red-500" },
  { key: "skipped", label: "Passées", fill: "fill-slate-300 dark:fill-slate-600" },
];

/** Camembert des réponses. Les nombres sont toujours écrits à côté : la couleur ne suffit pas à elle seule. */
export default function ResultPie({ tally, size }: { tally: Tally; size: number }) {
  const total = tally.right + tally.wrong + tally.skipped;
  const slices = SLICES.filter(({ key }) => tally[key] > 0);
  let before = 0;
  const point = (share: number) => {
    const angle = 2 * Math.PI * share - Math.PI / 2;
    return `${50 + 48 * Math.cos(angle)} ${50 + 48 * Math.sin(angle)}`;
  };
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={slices.map(({ key, label }) => `${label} : ${tally[key]}`).join(", ")}
      className="shrink-0"
    >
      {slices.map(({ key, label, fill }) => {
        const start = before / total;
        before += tally[key];
        const end = before / total;
        const title = <title>{`${label} : ${tally[key]} sur ${total} (${Math.round((100 * tally[key]) / total)} %)`}</title>;
        // Une part entière ne peut pas se dessiner avec un arc : son début et sa fin se confondent.
        if (slices.length === 1) {
          return (
            <circle key={key} cx={50} cy={50} r={48} className={fill}>
              {title}
            </circle>
          );
        }
        return (
          <path
            key={key}
            d={`M50 50 L${point(start)} A48 48 0 ${end - start > 0.5 ? 1 : 0} 1 ${point(end)} Z`}
            className={`${fill} stroke-white dark:stroke-slate-900`}
            strokeWidth={200 / size}
            strokeLinejoin="round"
          >
            {title}
          </path>
        );
      })}
    </svg>
  );
}

export { SLICES };
