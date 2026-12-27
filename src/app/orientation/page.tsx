import React from "react";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { JURY_REPORT, NOTICE, WISHES } from "@/lib/concours";
import { ROUTES, SCHOOLS, type Route } from "@/lib/ecoles";
import { placesOf } from "@/lib/orientation";
import SchoolQuiz from "@/components/orientation/SchoolQuiz";
import SchoolTable from "@/components/orientation/SchoolTable";

export const metadata: Metadata = {
  title: "Après la prépa ATS",
  description: "Les écoles du concours ATS : places, frais, villes, public ou privé, apprentissage, et un test pour trouver celle qui te va.",
};

const GROUPS: { id: Route["group"]; title: string }[] = [
  { id: "dossier", title: "Sur dossier" },
  { id: "apprentissage", title: "En apprentissage" },
  { id: "universite", title: "Recherche et université" },
];

const link = "underline hover:text-blue-600 dark:hover:text-sky-400";

export default function OrientationPage() {
  const places = placesOf(SCHOOLS.flatMap((school) => school.programs));
  const advice = [
    [
      "Classe tes vœux par ordre de préférence",
      `Tu reçois la première école de ta liste que ton classement permet. Mettre une école difficile en tête ne te fait rien perdre. La liste est ouverte ${WISHES.period}.`,
    ],
    [
      "Un rang ne se compare pas d'une école à l'autre",
      "Chaque école classe ses propres candidats. Le rang du dernier entré donne une idée pour cette école seulement, et il change chaque année.",
    ],
    [
      "La moitié des candidats sont classés",
      `En ${JURY_REPORT.year}, ${JURY_REPORT.ranked} des ${JURY_REPORT.present} candidats présents à tous les écrits ont été classés dans au moins une école.`,
    ],
    [
      "En apprentissage, l'école est gratuite",
      "L'entreprise paie la formation et te verse un salaire. Il faut d'abord trouver cette entreprise : commence à chercher tôt.",
    ],
  ];

  return (
    <div className="page-wide space-y-8">
      <header>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Après la prépa ATS</h1>
        <p className="mt-1 max-w-[44rem] text-slate-600 dark:text-slate-400">
          {SCHOOLS.length} écoles recrutent sur le concours en {NOTICE.year}, pour {places} places.{" "}
          <a href="#autres-voies" className={link}>
            D&apos;autres voies
          </a>{" "}
          passent par un dossier.
        </p>
      </header>

      <SchoolQuiz />

      <SchoolTable />

      <section id="autres-voies" aria-labelledby="titre-voies" className="space-y-4 scroll-mt-20 lg:scroll-mt-6">
        <div className="max-w-[44rem]">
          <h2 id="titre-voies" className="text-lg font-extrabold text-slate-900 dark:text-white">
            Sans passer par le classement du concours
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Beaucoup d&apos;écoles lisent ton dossier et l&apos;avis de tes professeurs : c&apos;est la « voie 2 » du concours. Inscris-toi au
            concours {WISHES.registration}, candidate auprès de chaque école, puis ajoute-la à ta liste de vœux pour qu&apos;elle puisse lire cet
            avis.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {GROUPS.map((group) => (
            <div key={group.id} className="p-4 sm:p-6">
              <h3 className="font-extrabold text-slate-900 dark:text-white">{group.title}</h3>
              <ul className="mt-1 divide-y divide-slate-200 dark:divide-slate-800">
                {ROUTES.filter((route) => route.group === group.id).map((route) => (
                  <li key={route.id} id={`voie-${route.id}`} className="py-3 last:pb-0 text-sm scroll-mt-20 lg:scroll-mt-6">
                    {route.url ? (
                      <a
                        href={route.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-bold text-blue-700 dark:text-sky-300 hover:underline"
                      >
                        {route.title} <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="font-bold text-slate-900 dark:text-white">{route.title}</span>
                    )}
                    <p className="text-slate-700 dark:text-slate-300">
                      {route.text}
                      {route.id === "polytech-dossier" && ` Candidature ${WISHES.polytech}.`}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="titre-voeux" className="space-y-4">
        <h2 id="titre-voeux" className="text-lg font-extrabold text-slate-900 dark:text-white">
          Avant de faire ta liste de vœux
        </h2>
        <dl className="grid md:grid-cols-2 gap-x-10 gap-y-5">
          {advice.map(([title, text]) => (
            <div key={title} className="text-sm">
              <dt className="font-bold text-slate-900 dark:text-white">{title}</dt>
              <dd className="mt-0.5 text-slate-700 dark:text-slate-300">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
        <p>
          Places, formations et frais :{" "}
          <a href={NOTICE.url} target="_blank" rel="noreferrer" className={link}>
            notice officielle {NOTICE.year}
          </a>
          . Élèves entrés et rangs :{" "}
          <a href={JURY_REPORT.url} target="_blank" rel="noreferrer" className={link}>
            rapport du jury {JURY_REPORT.year}
          </a>
          . Autres voies, et frais à confirmer :{" "}
          <a href="https://www.ats-newton.fr/ATS_ii_ecole_inge" target="_blank" rel="noreferrer" className={link}>
            base de l&apos;ATS Newton
          </a>
          . Carte : IGN, licence ouverte.
        </p>
        <p>Les places sont données à titre indicatif et les frais changent chaque année : vérifie sur le site de l&apos;école avant de t&apos;inscrire.</p>
      </footer>
    </div>
  );
}
