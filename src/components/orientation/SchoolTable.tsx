"use client";

import React, { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Search } from "lucide-react";
import { DOMAINS } from "@/lib/ecoles";
import { REGION_IDS, REGIONS, type RegionId } from "@/lib/france-map";
import {
  capital,
  citiesOf,
  countByRegion,
  domainName,
  euros,
  feesOf,
  listOf,
  NO_FILTER,
  placesOf,
  search,
  sortResults,
  type Filters,
  type Result,
  type SortKey,
} from "@/lib/orientation";
import FranceMap from "./FranceMap";
import SchoolDetails from "./SchoolDetails";

/** Lignes affichées avant « Afficher les autres écoles ». */
const FIRST_ROWS = 12;

const STATUSES: { id: Filters["status"]; label: string }[] = [
  { id: "toutes", label: "Toutes" },
  { id: "publique", label: "Publiques" },
  { id: "privee", label: "Privées" },
];

/** `up` : le premier clic trie du plus petit au plus grand, ou de A à Z. */
const SORTS: { key: SortKey; label: string; select: string; up: boolean }[] = [
  { key: "nom", label: "École", select: "Nom de l'école", up: true },
  { key: "statut", label: "Statut", select: "Publiques d'abord", up: true },
  { key: "places", label: "Places", select: "Le plus de places", up: false },
  { key: "frais", label: "Frais par an", select: "Les moins chères", up: true },
];

/** Plus une région a d'écoles, plus elle est foncée. Le nombre est toujours écrit dessus. */
const SHADES: [min: number, fill: string, text: string][] = [
  [10, "fill-blue-600", "fill-[#fff]"],
  [6, "fill-blue-400 dark:fill-blue-700", "fill-slate-900 dark:fill-[#fff]"],
  [3, "fill-blue-300 dark:fill-blue-800", "fill-slate-900 dark:fill-[#fff]"],
  [1, "fill-blue-200 dark:fill-blue-900", "fill-slate-900 dark:fill-[#fff]"],
  [0, "fill-slate-200 dark:fill-slate-800", ""],
];
const shadeOf = (count: number) => SHADES.find(([min]) => count >= min)!;

const field =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer";

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold text-slate-900 dark:text-white">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={field}>
        {children}
      </select>
    </div>
  );
}

function feesLabel(result: Result, filters: Filters): string {
  const cost = feesOf(result, filters.rhythm);
  return cost === 0 ? "gratuit" : (result.school.feesLabel ?? euros(cost));
}

/** Toutes les écoles du concours : filtres et carte d'un côté, tableau à trier de l'autre. */
export default function SchoolTable() {
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const [sort, setSort] = useState<{ key: SortKey; reverse: boolean }>({ key: "places", reverse: false });
  const [open, setOpen] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const results = useMemo(() => sortResults(search(filters), sort.key, sort.reverse, filters.rhythm), [filters, sort]);
  const counts = useMemo(() => countByRegion(filters), [filters]);
  const filtered = Object.keys(NO_FILTER).some((key) => filters[key as keyof Filters] !== NO_FILTER[key as keyof Filters]);
  const rows = showAll || results.length <= FIRST_ROWS + 2 ? results : results.slice(0, FIRST_ROWS);
  const places = results.reduce((total, { programs }) => total + placesOf(programs), 0);

  const update = (change: Partial<Filters>) => setFilters((current) => ({ ...current, ...change }));
  const toggleRegion = (id: RegionId) => update({ region: filters.region === id ? "" : id });
  const sortBy = (key: SortKey) => setSort((current) => ({ key, reverse: current.key === key && !current.reverse }));

  return (
    <section id="ecoles" aria-labelledby="titre-ecoles" className="space-y-4 scroll-mt-20 lg:scroll-mt-6">
      <div>
        <h2 id="titre-ecoles" className="text-lg font-extrabold text-slate-900 dark:text-white">
          Toutes les écoles du concours
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">Filtre, trie, puis ouvre une ligne pour voir les formations.</p>
      </div>

      <div className="grid xl:grid-cols-[17.5rem_minmax(0,1fr)] gap-4 items-start">
        <div className="xl:sticky xl:top-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div role="group" aria-label="Public ou privé" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
            {STATUSES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filters.status === id}
                onClick={() => update({ status: id })}
                className={`rounded-lg px-1 py-2 text-sm font-bold cursor-pointer ${
                  filters.status === id
                    ? "bg-white dark:bg-slate-950 text-blue-700 dark:text-sky-300"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-6 xl:block xl:space-y-4">
            <FranceMap
              className="hidden md:block w-full"
              color={(id) => shadeOf(counts.get(id) ?? 0)[1]}
              label={(id) => (counts.has(id) ? { text: String(counts.get(id)), color: shadeOf(counts.get(id)!)[2] } : null)}
              title={(id) => {
                const count = counts.get(id) ?? 0;
                return `${REGIONS[id].name} : ${count} école${count > 1 ? "s" : ""}`;
              }}
              selected={(id) => filters.region === id}
              outline={{ idle: "stroke-white dark:stroke-slate-900 [stroke-width:2]", selected: "stroke-slate-900 dark:stroke-white [stroke-width:4]" }}
              onSelect={toggleRegion}
            />
            <div className="grid grid-cols-2 xl:grid-cols-1 gap-3 content-start">
              <Select label="Région" value={filters.region} onChange={(value) => update({ region: value as Filters["region"] })}>
                <option value="">Toute la France</option>
                {REGION_IDS.filter((id) => id !== "corse")
                  .sort((a, b) => REGIONS[a].name.localeCompare(REGIONS[b].name, "fr"))
                  .map((id) => (
                    <option key={id} value={id}>
                      {REGIONS[id].name}
                    </option>
                  ))}
              </Select>
              <Select label="Domaine" value={filters.domain} onChange={(value) => update({ domain: value as Filters["domain"] })}>
                <option value="">Tous</option>
                {DOMAINS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
              <Select label="Rythme" value={filters.rhythm} onChange={(value) => update({ rhythm: value as Filters["rhythm"] })}>
                <option value="tous">Tous</option>
                <option value="etudiant">Étudiant</option>
                <option value="apprenti">Apprenti</option>
              </Select>
              <Select
                label="Frais par an"
                value={String(filters.budget ?? "")}
                onChange={(value) => update({ budget: value ? Number(value) : null })}
              >
                <option value="">Tous</option>
                <option value="0">Gratuit</option>
                <option value="1000">Moins de 1 000 €</option>
                <option value="5000">Moins de 5 000 €</option>
              </Select>
            </div>
          </div>

          {filtered && (
            <button
              type="button"
              onClick={() => setFilters(NO_FILTER)}
              className="text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              Effacer les filtres
            </button>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
            <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
              <strong className="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                {results.length} école{results.length > 1 ? "s" : ""}
              </strong>
              , {places} place{places > 1 ? "s" : ""}
            </p>
            <label className="relative flex-1 min-w-52 max-w-sm sm:ml-auto">
              <span className="sr-only">Chercher une école ou une ville</span>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
              <input
                type="search"
                value={filters.query}
                onChange={(event) => update({ query: event.target.value })}
                placeholder="École ou ville"
                autoComplete="off"
                className={`${field} pl-9 cursor-text placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400`}
              />
            </label>
            <div className="md:hidden flex items-center gap-2 w-full">
              <label htmlFor="tri-ecoles" className="text-sm font-bold text-slate-900 dark:text-white">
                Trier
              </label>
              <select
                id="tri-ecoles"
                value={sort.key}
                onChange={(event) => setSort({ key: event.target.value as SortKey, reverse: false })}
                className={field}
              >
                {SORTS.map(({ key, select }) => (
                  <option key={key} value={key}>
                    {select}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {results.length === 0 ? (
            <p className="border-t border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-700 dark:text-slate-300">
              Aucune école ne correspond à tous ces filtres. Enlève-en un, ou regarde les{" "}
              <a href="#autres-voies" className="font-semibold text-blue-700 dark:text-sky-300 underline">
                autres voies
              </a>
              .
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="hidden md:table-header-group border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <tr>
                  {SORTS.flatMap(({ key, label, up }) => {
                    const active = sort.key === key;
                    const right = key === "places" || key === "frais";
                    const rising = up !== sort.reverse;
                    const Arrow = rising ? ArrowUp : ArrowDown;
                    const head = (
                      <th
                        key={key}
                        scope="col"
                        aria-sort={active ? (rising ? "ascending" : "descending") : undefined}
                        className={`px-4 py-2 font-semibold ${right ? "text-right" : ""}`}
                      >
                        <button
                          type="button"
                          onClick={() => sortBy(key)}
                          className={`inline-flex items-center gap-1 -mx-1 px-1 py-1 whitespace-nowrap cursor-pointer hover:text-slate-900 dark:hover:text-white ${
                            right ? "flex-row-reverse" : ""
                          } ${active ? "font-bold text-slate-900 dark:text-white" : ""}`}
                        >
                          {label}
                          <Arrow className={`w-3.5 h-3.5 ${active ? "" : "opacity-0"}`} />
                        </button>
                      </th>
                    );
                    return key === "statut"
                      ? [
                          head,
                          <th key="domaines" scope="col" className="hidden lg:table-cell px-4 py-2 font-semibold">
                            Domaines
                          </th>,
                        ]
                      : [head];
                  })}
                  <th scope="col" className="w-10">
                    <span className="sr-only">Détails</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((result) => {
                  const { school, programs } = result;
                  const isOpen = open === school.id;
                  const cities = citiesOf(programs);
                  const total = placesOf(school.programs);
                  const shown = placesOf(programs);
                  const domains = DOMAINS.map(({ id }) => id).filter((id) => programs.some((program) => program.domains.includes(id)));
                  // La généraliste passe en premier ; au-delà de trois domaines, la fiche donne la suite.
                  const names = domains.includes("generaliste") ? ["generaliste" as const, ...domains.filter((id) => id !== "generaliste")] : domains;
                  const text = names.length > 4 ? `${names.slice(0, 3).map(domainName).join(", ")}…` : listOf(names.map(domainName));
                  return (
                    <React.Fragment key={school.id}>
                      <tr
                        onClick={() => setOpen(isOpen ? null : school.id)}
                        className={`border-t border-slate-200 dark:border-slate-800 cursor-pointer align-top ${
                          isOpen ? "bg-slate-50 dark:bg-slate-800/60" : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={`fiche-${school.id}`}
                            className="text-left text-[0.9375rem] font-bold leading-snug text-slate-900 dark:text-white cursor-pointer"
                          >
                            {school.name}
                          </button>
                          <span className="block text-slate-600 dark:text-slate-400">
                            <span className="md:hidden">{school.isPublic ? "Publique" : "Privée"}, </span>
                            {cities.length > 3 ? `${cities.length} villes` : listOf(cities)}
                          </span>
                          <span className="block lg:hidden text-slate-600 dark:text-slate-400">{capital(text)}</span>
                        </td>
                        <td className="hidden md:table-cell px-4 py-3 text-slate-700 dark:text-slate-300">{school.isPublic ? "Publique" : "Privée"}</td>
                        <td className="hidden lg:table-cell px-4 py-3 text-slate-700 dark:text-slate-300">{capital(text)}</td>
                        <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                          <span className="block text-[0.9375rem] font-bold text-slate-900 dark:text-white">
                            {shown}
                            <span className="md:hidden font-normal text-sm"> place{shown > 1 ? "s" : ""}</span>
                          </span>
                          {shown < total && <span className="block text-xs text-slate-600 dark:text-slate-400">sur {total}</span>}
                          <span className="block md:hidden text-slate-600 dark:text-slate-400">{feesLabel(result, filters)}</span>
                        </td>
                        <td className="hidden md:table-cell px-4 py-3 text-right tabular-nums text-slate-900 dark:text-white">{feesLabel(result, filters)}</td>
                        <td className="py-3 pr-3">
                          <ChevronDown aria-hidden="true" className={`w-4 h-4 mt-0.5 text-slate-500 dark:text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                        </td>
                      </tr>
                      {isOpen && (
                        <tr id={`fiche-${school.id}`} className="bg-slate-50 dark:bg-slate-800/60">
                          <td colSpan={6} className="px-4 pt-1 pb-5">
                            <SchoolDetails school={school} programs={programs} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}

          {rows.length < results.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-full border-t border-slate-200 dark:border-slate-800 p-4 text-sm font-bold text-blue-700 dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              Afficher les {results.length - rows.length} autres écoles
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
