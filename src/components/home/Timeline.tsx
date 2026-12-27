import type { Session } from "@/lib/concours";

const short = (date: string) => new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
/** « du 3 au 5 mai 2027 » devient « 3–5 mai », « début mai 2028 » devient « début mai ». */
const compact = (label: string) => label.replace(/^du /, "").replace(" au ", "–").replace(/ \d{4}$/, "");

/** Frise de l'année, de la rentrée aux oraux. Le trait jaune est aujourd'hui, comme la consigne du logo. */
export default function Timeline({ session, now }: { session: Session; now: number }) {
  const start = new Date(session.schoolStart).getTime();
  const end = new Date(session.end).getTime();
  const at = (date: string | number) => Math.min(100, Math.max(0, (100 * (new Date(date).getTime() - start)) / (end - start)));
  const today = at(now);
  const steps = [
    { label: "Rentrée", date: short(session.schoolStart), position: 0 },
    ...(session.registrationEnd
      ? [{ label: "Fin des inscriptions", date: short(session.registrationEnd), position: at(session.registrationEnd) }]
      : []),
    { label: "Écrits", date: compact(session.writtenLabel), position: at(session.writtenStart) },
    { label: "Oraux", date: compact(session.oralLabel), position: 100 },
  ];
  return (
    <div className="@container text-xs pt-4">
      <div className="relative h-7">
        <div className="absolute inset-x-0 top-3 h-1 rounded-full bg-white/30" />
        <div className="absolute left-0 top-3 h-1 rounded-full bg-[#fff]" style={{ width: `${today}%` }} />
        {steps.map((step) => (
          <span
            key={step.label}
            aria-hidden
            style={{ left: `${step.position}%` }}
            className={`absolute top-2 w-3 h-3 -translate-x-1/2 rounded-full border-2 border-white first:translate-x-0 last:-translate-x-full ${
              step.position <= today ? "bg-[#fff]" : "bg-blue-600 dark:bg-blue-900"
            } ${step.position === 0 ? "translate-x-0" : step.position === 100 ? "hidden @xs:block -translate-x-full" : ""}`}
          />
        ))}
        {today > 0 && today < 100 && (
          <span style={{ left: `${today}%` }} className="absolute top-0 w-1.5 h-7 -translate-x-1/2 rounded-full bg-amber-400">
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 pb-0.5 font-bold text-white whitespace-nowrap">
              Aujourd&apos;hui
            </span>
          </span>
        )}
      </div>
      <ol className="relative h-9 mt-1">
        {steps.map((step) => (
          <li
            key={step.label}
            style={step.position === 100 ? { right: 0 } : { left: `${step.position}%` }}
            className={`absolute top-0 leading-snug ${
              step.position === 0 ? "" : step.position === 100 ? "hidden @xs:block text-right" : "-translate-x-1/2 text-center whitespace-nowrap"
            }`}
          >
            {/* Sur une frise étroite, la date des oraux toucherait celle des écrits */}
            <span className={`block font-bold ${step.position === 100 ? "invisible @lg:visible" : ""}`}>{step.date}</span>
            <span className="block text-blue-50">{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
