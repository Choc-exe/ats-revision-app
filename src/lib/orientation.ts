import { CITIES, DOMAINS, ROUTES, SCHOOLS, type City, type DomainId, type Program, type Route, type School } from "./ecoles";
import { REGIONS, ZONES, type RegionId, type ZoneId } from "./france-map";

/** Choix des écoles après l'ATS : filtres, tri et questionnaire. Rien n'est envoyé au serveur. */

export const regionOf = (city: City): RegionId => CITIES[city];
export const euros = (amount: number) => `${amount.toLocaleString("fr-FR")} €`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const placesOf = (programs: Program[]) => sum(programs.map((program) => program.places));
export const citiesOf = (programs: Program[]) => [...new Set(programs.flatMap((program) => program.cities))];
/** Élèves entrés à la dernière session, toutes formations confondues. */
export const enteredIn = (school: School) =>
  sum([...school.programs.flatMap((program) => program.last ?? []), ...(school.last ?? [])].map((entry) => entry.entered));

/** L'apprentissage peut commencer dès le départ, ou après une année d'étudiant. */
const canWork = (program: Program) => program.rhythms.some((rhythm) => rhythm !== "etudiant");

export type RhythmChoice = "etudiant" | "apprenti" | "tous";

/** Ce que coûte la première année, selon le rythme choisi. */
export function costOf(school: School, program: Program, rhythm: RhythmChoice = "tous"): number {
  const student = program.rhythms.includes("etudiant") || program.rhythms.includes("mixte");
  if (!student || (rhythm === "apprenti" && program.rhythms.includes("apprenti"))) return 0;
  return school.fees;
}

/** Le moins cher des rythmes acceptés : une école payante est gratuite pour un apprenti. */
const cheapest = (school: School, program: Program, rhythm: RhythmChoice): number =>
  rhythm === "tous" ? Math.min(costOf(school, program), costOf(school, program, "apprenti")) : costOf(school, program, rhythm);

/* ---------- Liste : filtres et tri ---------- */

export interface Filters {
  status: "toutes" | "publique" | "privee";
  region: RegionId | "";
  domain: DomainId | "";
  rhythm: RhythmChoice;
  /** Frais de la première année au plus, en euros. */
  budget: number | null;
  query: string;
}

export const NO_FILTER: Filters = { status: "toutes", region: "", domain: "", rhythm: "tous", budget: null, query: "" };

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function fitsRhythm(program: Program, rhythm: RhythmChoice): boolean {
  if (rhythm === "tous") return true;
  return rhythm === "etudiant" ? program.rhythms.includes("etudiant") : canWork(program);
}

/** Formations de l'école qui passent tous les filtres. */
export function matching(school: School, filters: Filters): Program[] {
  if (filters.status !== "toutes" && school.isPublic !== (filters.status === "publique")) return [];
  const words = plain(filters.query).split(/\s+/).filter(Boolean);
  return school.programs.filter((program) => {
    if (filters.region && !program.cities.some((city) => regionOf(city) === filters.region)) return false;
    if (filters.domain && !program.domains.includes(filters.domain)) return false;
    if (!fitsRhythm(program, filters.rhythm)) return false;
    if (filters.budget !== null && costOf(school, program, filters.rhythm) > filters.budget) return false;
    if (words.length === 0) return true;
    const text = plain(
      [school.name, school.owner ?? "", school.about, program.label, ...program.cities, ...program.cities.map((city) => REGIONS[regionOf(city)].name)].join(" ")
    );
    return words.every((word) => text.includes(word));
  });
}

export interface Result {
  school: School;
  programs: Program[];
}

export const search = (filters: Filters): Result[] =>
  SCHOOLS.map((school) => ({ school, programs: matching(school, filters) })).filter((result) => result.programs.length > 0);

/** Nombre d'écoles par région, sans tenir compte de la région déjà choisie : la carte montre où regarder. */
export function countByRegion(filters: Filters): Map<RegionId, number> {
  const counts = new Map<RegionId, number>();
  for (const { programs } of search({ ...filters, region: "" })) {
    for (const region of new Set(citiesOf(programs).map(regionOf))) counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  return counts;
}

/** Frais affichés pour une école : ceux d'un étudiant, ou les plus bas pour un apprenti. */
export function feesOf({ school, programs }: Result, rhythm: RhythmChoice): number {
  const costs = programs.map((program) => costOf(school, program, rhythm));
  return rhythm === "apprenti" ? Math.min(...costs) : Math.max(...costs);
}

export type SortKey = "nom" | "statut" | "places" | "frais";

/** À égalité, l'ordre alphabétique : la liste ne bouge pas sans raison. */
export function sortResults(results: Result[], key: SortKey, reverse: boolean, rhythm: RhythmChoice): Result[] {
  const compare: Record<SortKey, (a: Result, b: Result) => number> = {
    nom: () => 0,
    statut: (a, b) => Number(b.school.isPublic) - Number(a.school.isPublic),
    places: (a, b) => placesOf(b.programs) - placesOf(a.programs),
    frais: (a, b) => feesOf(a, rhythm) - feesOf(b, rhythm),
  };
  const byName = (a: Result, b: Result) => a.school.name.localeCompare(b.school.name, "fr");
  const direction = reverse ? -1 : 1;
  return [...results].sort((a, b) =>
    key === "nom" ? direction * byName(a, b) : direction * compare[key](a, b) || byName(a, b)
  );
}

/* ---------- Questionnaire ---------- */

export type Priority = "domaine" | "lieu" | "places" | "prix";

export interface Answers {
  domains: DomainId[];
  /** Attiré par la recherche ou l'enseignement. */
  research: boolean;
  rhythm: RhythmChoice | null;
  /** Frais au plus, en euros. Infinity n'existe pas en JSON : 0 veut dire « pas de limite ». */
  budget: number | null;
  /** Liste vide : partout en France. */
  zones: ZoneId[] | null;
  first: Priority | null;
}

export const NO_ANSWER: Answers = { domains: [], research: false, rhythm: null, budget: null, zones: null, first: null };
export const MAX_DOMAINS = 3;
export const BUDGETS = [1000, 5000, 0];

export type Question = "domaines" | "rythme" | "budget" | "lieu" | "priorite";

/** Un apprenti ne paie pas ses études : la question des frais ne lui est pas posée. */
export const questionsFor = (answers: Answers): Question[] => [
  "domaines",
  "rythme",
  ...(answers.rhythm === "apprenti" ? [] : (["budget"] as const)),
  "lieu",
  "priorite",
];

export function isAnswered(answers: Answers, question: Question): boolean {
  switch (question) {
    case "domaines":
      return answers.domains.length > 0 || answers.research;
    case "rythme":
      return answers.rhythm !== null;
    case "budget":
      return answers.budget !== null;
    case "lieu":
      return answers.zones !== null;
    case "priorite":
      return answers.first !== null;
  }
}

export const isComplete = (answers: Answers) => questionsFor(answers).every((question) => isAnswered(answers, question));

/** Ce qui peut compter le plus : ni le lieu si tout convient, ni le prix pour un apprenti. */
export const prioritiesFor = (answers: Answers): Priority[] => [
  "domaine",
  ...(answers.zones?.length ? (["lieu"] as const) : []),
  "places",
  ...(answers.rhythm === "apprenti" ? [] : (["prix"] as const)),
];

export interface Reason {
  /** Faux : un point à connaître avant de choisir. */
  good: boolean;
  text: string;
}

export interface Suggestion {
  school: School;
  programs: Program[];
  score: number;
  reasons: Reason[];
}

const RESEARCH_SCHOOL = "ens-rennes";

export const domainName = (id: DomainId) => DOMAINS.find((domain) => domain.id === id)!.short;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** « a, b et c » */
export const listOf = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
/** « à Nantes », « au Mans » */
export const inCities = (cities: string[]) => `à ${listOf(cities)}`.replace(/^à Le /, "au ");

/** De 0 à 1 : à quel point la formation correspond aux domaines choisis. */
function domainScore(program: Program, chosen: DomainId[]): number {
  if (chosen.length === 0) return 0.5;
  const general = program.domains.includes("generaliste");
  if (general && chosen.includes("generaliste")) return 1;
  const found = chosen.filter((id) => id !== "generaliste" && program.domains.includes(id)).length;
  if (found === 0) return 0;
  // Dans une école généraliste, le domaine n'est qu'une option parmi d'autres.
  return (general ? 0.6 : 0.85) + 0.15 * (found / chosen.length);
}

const inZones = (program: Program, zones: ZoneId[]) => program.cities.filter((city) => zones.includes(REGIONS[regionOf(city)].zone));

function rhythmReason(programs: Program[], wanted: RhythmChoice): string | null {
  if (wanted === "etudiant") return null;
  const rhythms = new Set(programs.flatMap((program) => program.rhythms));
  if (wanted === "tous" && rhythms.has("etudiant")) {
    if (rhythms.has("apprenti")) return "Étudiant ou apprenti, au choix";
    return rhythms.has("mixte") ? "Apprentissage possible dès la 2e année" : null;
  }
  return rhythms.has("apprenti") ? "Apprenti pendant trois ans" : "Étudiant un an, puis apprenti deux ans";
}

function costReason(school: School, programs: Program[], wanted: RhythmChoice, budget: number | null): Reason {
  const cost = feesOf({ school, programs }, wanted);
  if (cost === 0) return { good: true, text: "Gratuit : l'entreprise paie l'école" };
  const free = programs.some((program) => cheapest(school, program, wanted) === 0);
  // Apprenti dès la deuxième année : seule la première est payante.
  const oneYear = programs.every((program) => !program.rhythms.includes("etudiant")) || wanted === "apprenti";
  const amount = school.feesLabel ? `Frais ${school.feesLabel} de ta famille` : `${euros(cost)}${oneYear ? " la 1re année" : " par an"}`;
  const end = oneYear ? ", puis gratuit" : free ? ", gratuit en apprentissage" : "";
  return {
    good: cost <= 5000 || free || budget === 0,
    text: `${amount}${school.toConfirm ? " environ" : ""}${end}`,
  };
}

function explain(school: School, programs: Program[], answers: Answers): Reason[] {
  const reasons: Reason[] = [];
  const add = (good: boolean, text: string) => reasons.push({ good, text });
  const wanted = answers.rhythm ?? "tous";

  if (school.id === RESEARCH_SCHOOL && answers.research) add(true, "Formation par la recherche, payée environ 1 800 € brut par mois");
  const domains = new Set(programs.flatMap((program) => program.domains));
  const found = answers.domains.filter((id) => id !== "generaliste" && domains.has(id));
  if (domains.has("generaliste"))
    add(true, found.length > 0 ? `Généraliste, avec ${listOf(found.map(domainName))} parmi ses domaines` : "Généraliste : tu choisis ta spécialité plus tard");
  else if (found.length > 0) add(true, capital(listOf(found.map(domainName))));

  const rhythm = rhythmReason(programs, wanted);
  if (rhythm) add(true, rhythm);
  reasons.push(costReason(school, programs, wanted, answers.budget));

  const cities = citiesOf(programs);
  const zones = answers.zones ?? [];
  const near = [...new Set(programs.flatMap((program) => inZones(program, zones)))];
  if (zones.length > 0 && near.length === 0) add(false, `${capital(inCities(cities))}, hors de tes régions`);
  else {
    const shown = near.length > 0 ? near : cities;
    add(true, shown.length > 3 ? `${shown.length} villes au choix` : capital(inCities(shown)));
  }

  const places = placesOf(programs);
  add(places > 3, places === 1 ? "Une seule place" : `${places > 3 ? "" : "Seulement "}${places} places`);
  return reasons;
}

const WEIGHTS: Record<Priority, number> = { domaine: 5, lieu: 3, places: 1.5, prix: 1 };

/** Places de ces formations, ou élèves entrés à la dernière session s'ils étaient plus nombreux. */
function intake(school: School, programs: Program[]): number {
  const whole = programs.length === school.programs.length;
  const entered = whole ? enteredIn(school) : sum(programs.map((program) => program.last?.entered ?? 0));
  return Math.max(placesOf(programs), entered);
}

/**
 * Écoles classées de la plus proche des réponses à la plus éloignée.
 * Le rythme et le budget éliminent ; le domaine, le lieu, les places et le prix classent.
 */
export function suggest(answers: Answers): Suggestion[] {
  const weight = { ...WEIGHTS };
  if (answers.first) weight[answers.first] += 3;
  const wanted = answers.rhythm ?? "tous";
  // Un apprenti ne paie rien ou presque : un ancien choix de budget ne compte plus.
  const budget = wanted === "apprenti" ? null : answers.budget;
  const zones = answers.zones ?? [];

  return SCHOOLS.flatMap((school) => {
    const kept = school.programs
      .filter((program) => fitsRhythm(program, wanted) && (!budget || cheapest(school, program, wanted) <= budget))
      .map((program) => ({
        program,
        fit: domainScore(program, answers.domains),
        near: inZones(program, zones).length > 0 ? 1 : 0,
      }))
      .filter(({ fit }) => fit > 0);
    if (kept.length === 0) return [];
    // Une formation dans la bonne région passe avant celles des autres campus.
    const programs = (kept.some(({ near }) => near) ? kept.filter(({ near }) => near) : kept).map(({ program }) => program);
    const cost = Math.min(...programs.map((program) => cheapest(school, program, wanted)));
    const score =
      Math.max(...kept.map(({ fit, near }) => weight.domaine * fit + weight.lieu * near)) +
      weight.places * Math.min(1, intake(school, programs) / 25) +
      weight.prix * (1 - Math.min(1, cost / 10000)) +
      (school.id === RESEARCH_SCHOOL && answers.research ? 6 : 0);
    return [{ school, programs, score, reasons: explain(school, programs, { ...answers, budget }) }];
  }).sort((a, b) => b.score - a.score || a.school.name.localeCompare(b.school.name, "fr"));
}

/** Autres voies à regarder, d'après les mêmes réponses. */
export function otherRoutes(answers: Answers): Route[] {
  const ids: string[] = [];
  if (answers.research) ids.push("ens-paris-saclay", "licence");
  if (answers.rhythm !== "etudiant") ids.push("imt", "en-direct");
  if (answers.rhythm !== "apprenti") ids.push("polytech-dossier", ...(answers.research ? [] : ["insa"]));
  return ids.slice(0, 3).map((id) => ROUTES.find((route) => route.id === id)!);
}

/* ---------- Réponses gardées sur cet appareil ---------- */

const KEY = "ats-orientation-v1";

const oneOf = <T extends string>(value: unknown, known: readonly T[]): T | null => known.find((item) => item === value) ?? null;

/** Ne garde que des réponses connues : le stockage peut être abîmé. */
export function readAnswers(): Answers {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const domains = DOMAINS.map(({ id }) => id).filter((id) => Array.isArray(saved.domains) && saved.domains.includes(id));
    return {
      domains: domains.slice(0, MAX_DOMAINS),
      research: saved.research === true,
      rhythm: oneOf(saved.rhythm, ["etudiant", "apprenti", "tous"]),
      budget: BUDGETS.includes(saved.budget) ? saved.budget : null,
      zones: Array.isArray(saved.zones) ? ZONES.map(({ id }) => id).filter((id) => saved.zones.includes(id)) : null,
      first: oneOf(saved.first, ["domaine", "lieu", "places", "prix"]),
    };
  } catch {
    return NO_ANSWER;
  }
}

export function saveAnswers(answers: Answers) {
  try {
    localStorage.setItem(KEY, JSON.stringify(answers));
  } catch {
    // Stockage bloqué : les réponses ne valent que pour cette visite.
  }
}
