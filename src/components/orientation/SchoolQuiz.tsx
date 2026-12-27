"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Building2,
  Check,
  ChevronDown,
  CircuitBoard,
  CodeXml,
  Cog,
  Compass,
  Factory,
  Layers,
  Microscope,
  Minus,
  Plane,
  RotateCcw,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { DOMAINS, type DomainId } from "@/lib/ecoles";
import { REGIONS, ZONES, type ZoneId } from "@/lib/france-map";
import {
  capital,
  domainName,
  isAnswered,
  isComplete,
  listOf,
  MAX_DOMAINS,
  NO_ANSWER,
  otherRoutes,
  prioritiesFor,
  questionsFor,
  readAnswers,
  saveAnswers,
  suggest,
  type Answers,
  type Priority,
  type Question,
  type RhythmChoice,
  type Suggestion,
} from "@/lib/orientation";
import FranceMap from "./FranceMap";
import SchoolDetails from "./SchoolDetails";

/** Écoles proposées d'un coup. */
const PAGE = 5;

const ICONS: Record<DomainId, LucideIcon> = {
  mecanique: Cog,
  electronique: CircuitBoard,
  informatique: CodeXml,
  robotique: Bot,
  energie: Zap,
  production: Factory,
  transports: Plane,
  construction: Building2,
  materiaux: Layers,
  generaliste: Compass,
};

const TITLES: Record<Question, { title: string; help: string }> = {
  domaines: { title: "Qu'est-ce qui te plaît ?", help: `Choisis jusqu'à ${MAX_DOMAINS} domaines.` },
  rythme: { title: "Étudiant ou apprenti ?", help: "Le diplôme est le même." },
  budget: { title: "Combien peux-tu payer par an ?", help: "Pour un boursier, la plupart des écoles publiques sont gratuites." },
  lieu: { title: "Où veux-tu étudier ?", help: "Une ou plusieurs régions." },
  priorite: { title: "Qu'est-ce qui compte le plus ?", help: "Ce choix pèse plus que les autres dans le classement." },
};

const RHYTHMS: { id: RhythmChoice; label: string; detail: string; short: string }[] = [
  { id: "etudiant", label: "Étudiant", detail: "Des cours à temps plein et des stages", short: "Étudiant" },
  { id: "apprenti", label: "Apprenti", detail: "École et entreprise en alternance, avec un salaire", short: "Apprenti" },
  { id: "tous", label: "Les deux me vont", detail: "Je choisirai plus tard", short: "Étudiant ou apprenti" },
];

const BUDGET_OPTIONS = [
  { value: 1000, label: "Moins de 1 000 €", detail: "La plupart des écoles publiques" },
  { value: 5000, label: "Jusqu'à 5 000 €", detail: "Toutes les écoles publiques, sauf une" },
  { value: 0, label: "Plus de 5 000 €", detail: "Les écoles privées aussi, de 8 000 à 12 000 €" },
];

const PRIORITIES: Record<Priority, { label: string; detail: string; short: string }> = {
  domaine: { label: "Le domaine", detail: "Étudier ce que j'aime", short: "Le domaine d'abord" },
  lieu: { label: "Le lieu", detail: "Rester dans mes régions", short: "Le lieu d'abord" },
  places: { label: "Le nombre de places", detail: "Avoir plus de chances d'entrer", short: "Les places d'abord" },
  prix: { label: "Le prix", detail: "Payer le moins possible", short: "Le prix d'abord" },
};

const zoneRegions = (zone: ZoneId) =>
  Object.values(REGIONS)
    .filter((region) => region.zone === zone && region.name !== "Corse")
    .map((region) => region.name);

/** Une réponse à cocher, sur la carte bleue. */
function Choice({ active, onClick, Icon, label, detail, disabled }: { active: boolean; onClick: () => void; Icon?: LucideIcon; label: string; detail?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left enabled:cursor-pointer disabled:opacity-60 ${
        active ? "border-[#fff] bg-[#fff] text-blue-700" : "border-white/25 bg-black/15 text-white enabled:hover:bg-black/30"
      }`}
    >
      {/* Sur un très petit téléphone, l'icône prendrait la place du texte. */}
      {Icon && <Icon className="hidden min-[390px]:block w-5 h-5 shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm sm:text-[0.9375rem] font-bold leading-snug">{label}</span>
        {detail && <span className="block text-[0.8125rem] leading-snug">{detail}</span>}
      </span>
    </button>
  );
}

function ResultRow({ suggestion, rank }: { suggestion: Suggestion; rank: number }) {
  const [open, setOpen] = useState(false);
  const { school, programs, reasons } = suggestion;
  return (
    <li className="border-t border-slate-200 dark:border-slate-800">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full grid grid-cols-[2rem_minmax(0,1fr)_auto] md:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.7fr)_1.25rem] gap-x-2 sm:gap-x-4 gap-y-2 items-start px-4 sm:px-6 py-4 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span className="text-2xl font-extrabold leading-none tabular-nums text-blue-600 dark:text-sky-400">{rank}</span>
        <span className="min-w-0">
          <span className="block text-base font-extrabold leading-snug text-slate-900 dark:text-white">{school.name}</span>
          <span className="block text-sm text-slate-600 dark:text-slate-400">École {school.isPublic ? "publique" : "privée"}</span>
        </span>
        <span className="col-start-2 col-span-2 row-start-2 md:col-start-3 md:col-span-1 md:row-start-1 grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
          {reasons.map(({ good, text }) => {
            const Mark = good ? Check : Minus;
            return (
              <span key={text} className="flex gap-2 text-sm leading-snug text-slate-700 dark:text-slate-300">
                <Mark
                  aria-label={good ? "Correspond" : "À noter"}
                  strokeWidth={3}
                  className={`w-4 h-4 mt-0.5 shrink-0 ${good ? "text-blue-600 dark:text-sky-400" : "text-slate-500 dark:text-slate-400"}`}
                />
                {text}
              </span>
            );
          })}
        </span>
        <ChevronDown aria-hidden="true" className={`row-start-1 col-start-3 md:col-start-4 w-5 h-5 text-slate-500 dark:text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-4 sm:px-6 md:pl-[5rem] pt-2 pb-6">
          <SchoolDetails school={school} programs={programs} />
        </div>
      )}
    </li>
  );
}

/** Questionnaire : cinq questions au plus, puis les écoles classées, avec les raisons de chaque choix. */
export default function SchoolQuiz() {
  const [answers, setAnswers] = useState<Answers>(NO_ANSWER);
  const [question, setQuestion] = useState<Question>("domaines");
  const [done, setDone] = useState(false);
  // Une seule réponse à changer depuis le résultat : on y revient aussitôt.
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    const saved = readAnswers();
    setAnswers(saved);
    setDone(isComplete(saved));
  }, []);

  // Le lecteur d'écran lit la nouvelle question ; rien ne bouge à l'ouverture de la page.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    // Le haut de la carte revient à l'écran s'il était passé au-dessus.
    const card = heading.current?.closest("section");
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start" });
  }, [question, done]);

  const suggestions = useMemo(() => (done ? suggest(answers) : []), [answers, done]);
  const questions = questionsFor(answers);
  const index = questions.indexOf(question);

  /** Passe à la suite avec ces réponses : question suivante, ou résultat. */
  const advance = (next: Answers) => {
    moved.current = true;
    const list = questionsFor(next);
    // Une priorité qui n'a plus de sens est à choisir de nouveau.
    const clean = next.first && !prioritiesFor(next).includes(next.first) ? { ...next, first: null } : next;
    setAnswers(clean);
    saveAnswers(clean);
    const missing = list.find((item) => !isAnswered(clean, item));
    const following = editing ? missing : list[list.indexOf(question) + 1];
    if (following) setQuestion(following);
    else {
      setDone(true);
      setEditing(false);
      setShown(PAGE);
    }
  };

  const edit = (target: Question) => {
    moved.current = true;
    setQuestion(target);
    setEditing(true);
    setDone(false);
  };

  const restart = () => {
    moved.current = true;
    setAnswers(NO_ANSWER);
    saveAnswers(NO_ANSWER);
    setQuestion("domaines");
    setEditing(false);
    setDone(false);
  };

  const toggleDomain = (id: DomainId) => {
    const kept = answers.domains.includes(id) ? answers.domains.filter((item) => item !== id) : [...answers.domains, id];
    if (kept.length <= MAX_DOMAINS) setAnswers({ ...answers, domains: kept });
  };
  const zones = answers.zones ?? [];
  const toggleZone = (id: ZoneId) => setAnswers({ ...answers, zones: zones.includes(id) ? zones.filter((item) => item !== id) : [...zones, id] });

  if (done) {
    const recap: [Question, string][] = [
      ["domaines", capital(listOf([...answers.domains.map(domainName), ...(answers.research ? ["recherche"] : [])]))],
      ["rythme", RHYTHMS.find(({ id }) => id === answers.rhythm)!.short],
      ...(answers.rhythm === "apprenti"
        ? []
        : ([["budget", BUDGET_OPTIONS.find(({ value }) => value === answers.budget)!.label]] as [Question, string][])),
      ["lieu", zones.length === 0 ? "Partout en France" : ZONES.filter(({ id }) => zones.includes(id)).map(({ label }) => label).join(", ")],
      ["priorite", PRIORITIES[answers.first!].short],
    ];
    const routes = otherRoutes(answers);
    return (
      <section aria-labelledby="titre-test" className="scroll-mt-[4.25rem] lg:scroll-mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <h2 id="titre-test" ref={heading} tabIndex={-1} className="no-ring text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Les écoles qui te vont le mieux
            </h2>
            <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
              <RotateCcw className="w-4 h-4" /> Refaire le test
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {recap.map(([target, text]) => (
              <li key={target}>
                <button
                  type="button"
                  onClick={() => edit(target)}
                  title="Changer cette réponse"
                  className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 dark:hover:border-sky-400 cursor-pointer"
                >
                  {text}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <ol>
          {suggestions.slice(0, shown).map((suggestion, position) => (
            <ResultRow key={suggestion.school.id} suggestion={suggestion} rank={position + 1} />
          ))}
        </ol>
        {shown < suggestions.length && (
          <button
            type="button"
            onClick={() => setShown(shown + PAGE)}
            className="w-full border-t border-slate-200 dark:border-slate-800 p-4 text-sm font-bold text-blue-700 dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            Voir {Math.min(PAGE, suggestions.length - shown) > 1 ? `${Math.min(PAGE, suggestions.length - shown)} écoles` : "une école"} de plus
          </button>
        )}

        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 sm:p-6 space-y-2 text-sm text-slate-700 dark:text-slate-300">
          <h3 className="font-bold text-slate-900 dark:text-white">Regarde aussi, sans passer par le classement du concours</h3>
          <ul className="space-y-1.5">
            {routes.map(({ id, title, text }) => (
              <li key={id}>
                <a href={`#voie-${id}`} className="font-bold text-blue-700 dark:text-sky-300 hover:underline">
                  {title}
                </a>
                {" : "}
                {text.charAt(0).toLowerCase() + text.slice(1)}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  const several = question === "domaines" || question === "lieu";
  const { title, help } = TITLES[question];
  return (
    <section aria-labelledby="titre-test" className="scroll-mt-[4.25rem] lg:scroll-mt-4 rounded-2xl bg-blue-600 dark:bg-blue-900 text-white p-5 sm:p-7 flex flex-col gap-5 sm:min-h-[25rem]">
      <div className="flex items-center justify-between gap-4 text-sm font-semibold">
        <p>Quelle école te va le mieux ?</p>
        <p className="flex items-center gap-3 tabular-nums">
          <span aria-hidden="true" className="hidden sm:flex gap-1">
            {questions.map((item, position) => (
              <span key={item} className={`h-1.5 w-7 rounded-full ${position <= index ? "bg-[#fff]" : "bg-white/30"}`} />
            ))}
          </span>
          Question {index + 1} sur {questions.length}
        </p>
      </div>

      <div key={question} className="step-in flex-1 space-y-5">
        <div>
          <h2 id="titre-test" ref={heading} tabIndex={-1} className="no-ring text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
            {title}
          </h2>
          <p className="mt-1 text-sm sm:text-base">{help}</p>
        </div>

        {question === "domaines" && (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-2.5">
            {DOMAINS.map(({ id, label }) => {
              const active = answers.domains.includes(id);
              return (
                <Choice
                  key={id}
                  Icon={ICONS[id]}
                  label={id === "generaliste" ? "Un peu de tout" : label}
                  active={active}
                  disabled={!active && answers.domains.length >= MAX_DOMAINS}
                  onClick={() => toggleDomain(id)}
                />
              );
            })}
            <Choice Icon={Microscope} label="Recherche, enseignement" active={answers.research} onClick={() => setAnswers({ ...answers, research: !answers.research })} />
          </div>
        )}

        {question === "rythme" && (
          <div className="grid sm:grid-cols-3 gap-2.5">
            {RHYTHMS.map(({ id, label, detail }) => (
              <Choice key={id} label={label} detail={detail} active={answers.rhythm === id} onClick={() => advance({ ...answers, rhythm: id })} />
            ))}
          </div>
        )}

        {question === "budget" && (
          <div className="grid sm:grid-cols-3 gap-2.5">
            {BUDGET_OPTIONS.map(({ value, label, detail }) => (
              <Choice key={value} label={label} detail={detail} active={answers.budget === value} onClick={() => advance({ ...answers, budget: value })} />
            ))}
          </div>
        )}

        {question === "lieu" && (
          <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_13rem] lg:grid-cols-[minmax(0,1fr)_15rem] sm:gap-8 items-start">
            <div className="grid md:grid-cols-2 gap-2.5">
              <Choice label="Partout en France" active={answers.zones !== null && zones.length === 0} onClick={() => setAnswers({ ...answers, zones: [] })} />
              {ZONES.map(({ id, label }) => (
                <Choice
                  key={id}
                  label={label}
                  detail={zoneRegions(id).length > 1 ? zoneRegions(id).join(", ") : undefined}
                  active={zones.includes(id)}
                  onClick={() => toggleZone(id)}
                />
              ))}
            </div>
            <FranceMap
              className="hidden sm:block w-full"
              color={(id) => (zones.includes(REGIONS[id].zone) || (answers.zones !== null && zones.length === 0) ? "fill-[#fff]" : "fill-black/20")}
              selected={() => false}
              outline={{ idle: "stroke-blue-600 dark:stroke-blue-900 [stroke-width:2]", selected: "" }}
              title={(id) => REGIONS[id].name}
              onSelect={(id) => toggleZone(REGIONS[id].zone)}
            />
          </div>
        )}

        {question === "priorite" && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {prioritiesFor(answers).map((id) => (
              <Choice key={id} label={PRIORITIES[id].label} detail={PRIORITIES[id].detail} active={answers.first === id} onClick={() => advance({ ...answers, first: id })} />
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        {index > 0 && !editing ? (
          <button
            type="button"
            onClick={() => {
              moved.current = true;
              setQuestion(questions[index - 1]);
            }}
            className="rounded-xl px-4 py-3 -ml-4 text-sm font-bold hover:bg-white/15 cursor-pointer"
          >
            Retour
          </button>
        ) : (
          <p className="text-sm">{index === 0 && !editing && "Une minute, et tes réponses restent dans ton navigateur."}</p>
        )}
        {several && (
          <button
            type="button"
            disabled={!isAnswered(answers, question)}
            onClick={() => advance(answers)}
            className="rounded-xl bg-[#fff] text-blue-700 px-6 py-3 text-base font-extrabold enabled:hover:bg-blue-50 enabled:cursor-pointer disabled:opacity-60"
          >
            {editing ? "Voir le résultat" : "Suivant"}
          </button>
        )}
      </div>
    </section>
  );
}
