import React from "react";
import { ExternalLink } from "lucide-react";
import { JURY_REPORT } from "@/lib/concours";
import type { Entry, Program, School } from "@/lib/ecoles";
import { capital, euros, inCities } from "@/lib/orientation";

function EntryLine({ entry, label }: { entry: Entry; label?: string }) {
  const { entered, rank } = entry;
  return (
    <>
      Entrés en {JURY_REPORT.year}
      {label && ` (${label})`} :{" "}
      {entered === 0 ? "personne" : `${entered} élève${entered > 1 ? "s" : ""}${rank ? `, le dernier classé ${rank}e` : ""}`}
    </>
  );
}

function rhythmText({ rhythms }: Program): string {
  if (rhythms.includes("etudiant") && rhythms.includes("apprenti")) return "étudiant ou apprenti";
  if (rhythms.includes("etudiant") && rhythms.includes("mixte")) return "étudiant, apprentissage possible dès la 2e année";
  if (rhythms.includes("mixte")) return "étudiant un an, puis apprenti";
  return rhythms.includes("apprenti") ? "apprenti" : "étudiant";
}

function feesText(school: School): string {
  if (school.fees === 0) return "Gratuit, car tout se fait en apprentissage.";
  const free = school.programs.some((program) => !program.rhythms.every((rhythm) => rhythm === "etudiant"));
  const oneYear = school.programs.every((program) => program.rhythms.every((rhythm) => rhythm === "mixte"));
  const amount = school.feesLabel
    ? (school.feesNote ?? capital(school.feesLabel))
    : `${euros(school.fees)}${oneYear ? " la première année, puis gratuit en apprentissage." : " par an pour un étudiant."}`;
  return [
    amount,
    school.toConfirm && "Montant à confirmer sur le site de l'école.",
    !school.feesLabel && school.feesNote,
    !oneYear && free && "Gratuit pendant l'apprentissage.",
    school.grant,
  ]
    .filter(Boolean)
    .join(" ")
    .replaceAll(" €", "\u00a0€");
}

/** « À Calais, étudiant » ; la ville n'est pas répétée si le nom de la formation la donne déjà. */
function whereAndHow(program: Program): string {
  const named = program.cities.every((city) => program.label.includes(city));
  return capital(named ? rhythmText(program) : `${inCities(program.cities)}, ${rhythmText(program)}`);
}

/** Fiche d'une école : ses formations, puis ce qu'il faut savoir avant de la mettre dans ses vœux. */
export default function SchoolDetails({ school, programs }: { school: School; programs: Program[] }) {
  const facts = [
    ["Statut", `École ${school.isPublic ? "publique" : "privée"}${school.owner ? `, ${school.owner}` : ""}.`],
    ["Frais", feesText(school)],
    ["Oral", `${school.oral ?? "Oral commun du concours"}.`],
    ["À savoir", school.note],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-x-8 gap-y-5 text-sm text-slate-700 dark:text-slate-300">
      <div className="space-y-3">
        <p>{school.about}</p>
        <ul className="border-y border-slate-200 dark:border-slate-700 divide-y divide-slate-200 dark:divide-slate-700">
          {school.programs.map((program) => {
            // Les formations écartées par les filtres restent visibles, en retrait.
            const kept = programs.includes(program) ? "font-bold text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-400";
            return (
              <li key={program.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-2.5">
                <span className={kept}>{program.label}</span>
                <span className={`text-right tabular-nums ${kept}`}>
                  {program.places} place{program.places > 1 ? "s" : ""}
                </span>
                <span className="col-span-2 text-slate-600 dark:text-slate-400">{whereAndHow(program)}</span>
                {program.last && (
                  <span className="col-span-2 text-slate-600 dark:text-slate-400">
                    <EntryLine entry={program.last} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {school.last?.map((entry) => (
          <p key={entry.label}>
            <EntryLine entry={entry} label={entry.label} />
          </p>
        ))}
      </div>
      <div className="space-y-4">
        <dl className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
          {facts.map(([name, value]) => (
            <React.Fragment key={name}>
              <dt className="font-bold text-slate-900 dark:text-white">{name}</dt>
              <dd>{value}</dd>
            </React.Fragment>
          ))}
        </dl>
        <a
          href={school.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2.5 font-bold text-blue-700 dark:text-sky-300 hover:border-blue-500 dark:hover:border-sky-400"
        >
          Site de l&apos;école <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
