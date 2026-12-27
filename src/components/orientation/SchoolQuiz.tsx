"use client";

import React, { useMemo, useRef, useState } from "react";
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
  ShieldCheck,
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
  questionsFor,
  readAnswers,
  saveAnswers,
  suggest,
  type Answers,
  type Question,
  type RhythmChoice,
  type Suggestion,
} from "@/lib/orientation";
import Dialog from "@/components/layout/Dialog";
import FranceMap from "./FranceMap";
import SchoolDetails from "./SchoolDetails";

/** Écoles proposées d'un coup. */
const PAGE = 5;

const ICONS: Record<DomainId, LucideIcon> = {
  mecanique: Cog,
  electronique: CircuitBoard,
  informatique: CodeXml,
  cybersecurite: ShieldCheck,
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

const zoneRegions = (zone: ZoneId) =>
  Object.values(REGIONS)
    .filter((region) => region.zone === zone && region.name !== "Corse")
    .map((region) => region.name);

/** Une nouvelle question prend le focus : le lecteur d'écran la lit, et la fenêtre remonte jusqu'à elle. */
const focusOnArrival = (node: HTMLElement | null) => node?.focus();

const textButton = "inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer";

function Choice({ active, onClick, Icon, label, detail, disabled }: { active: boolean; onClick: () => void; Icon?: LucideIcon; label: string; detail?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors enabled:cursor-pointer disabled:opacity-50 ${
        active
          ? "border-blue-600 dark:border-sky-400 bg-blue-50/60 dark:bg-sky-950/40"
          : "border-slate-200 dark:border-slate-700 enabled:hover:border-blue-500 dark:enabled:hover:border-sky-400"
      }`}
    >
      {/* Sur un très petit téléphone, l'icône prendrait la place du texte. */}
      {Icon && <Icon className={`hidden min-[390px]:block w-5 h-5 shrink-0 ${active ? "text-blue-600 dark:text-sky-400" : "text-slate-500 dark:text-slate-400"}`} />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug">{label}</span>
        {detail && <span className="block text-xs text-slate-600 dark:text-slate-400">{detail}</span>}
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
        className="w-full grid grid-cols-[1.5rem_minmax(0,1fr)_auto] md:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.7fr)_1.25rem] gap-x-2 sm:gap-x-4 gap-y-2 items-start px-4 sm:px-6 py-3.5 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span className="text-lg font-extrabold leading-snug tabular-nums text-blue-600 dark:text-sky-400">{rank}</span>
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
        <div className="px-4 sm:px-6 md:pl-16 pt-2 pb-6">
          <SchoolDetails school={school} programs={programs} />
        </div>
      )}
    </li>
  );
}

/** Quatre questions au plus, puis les écoles classées, avec les raisons de chaque choix. */
function QuizDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [answers, setAnswers] = useState<Answers>(readAnswers);
  const [question, setQuestion] = useState<Question>("domaines");
  const [done, setDone] = useState(() => isComplete(answers));
  // Une seule réponse à changer depuis le résultat : on y revient aussitôt.
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const suggestions = useMemo(() => (done ? suggest(answers) : []), [answers, done]);
  const questions = questionsFor(answers);
  const index = questions.indexOf(question);
  const zones = answers.zones ?? [];

  /** Passe à la suite avec ces réponses : question suivante, ou résultat. */
  const advance = (next: Answers) => {
    setAnswers(next);
    saveAnswers(next);
    const list = questionsFor(next);
    const following = editing ? list.find((item) => !isAnswered(next, item)) : list[list.indexOf(question) + 1];
    if (following) setQuestion(following);
    else {
      setDone(true);
      setEditing(false);
      setShown(PAGE);
    }
  };

  const edit = (target: Question) => {
    setQuestion(target);
    setEditing(true);
    setDone(false);
  };

  const restart = () => {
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
  const toggleZone = (id: ZoneId) => setAnswers({ ...answers, zones: zones.includes(id) ? zones.filter((item) => item !== id) : [...zones, id] });

  if (done) {
    const recap: [Question, string][] = [
      ["domaines", capital(listOf([...answers.domains.map(domainName), ...(answers.research ? ["recherche"] : [])]))],
      ["rythme", RHYTHMS.find(({ id }) => id === answers.rhythm)!.short],
      ...(answers.rhythm === "apprenti"
        ? []
        : ([["budget", BUDGET_OPTIONS.find(({ value }) => value === answers.budget)!.label]] as [Question, string][])),
      ["lieu", zones.length === 0 ? "Partout en France" : ZONES.filter(({ id }) => zones.includes(id)).map(({ label }) => label).join(", ")],
    ];
    const next = Math.min(PAGE, suggestions.length - shown);
    return (
      <Dialog dialog={dialog} title="Quelle école te va le mieux ?" onClose={onClose} className="max-w-4xl" bodyClassName="pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6">
          <h3 ref={focusOnArrival} tabIndex={-1} className="no-ring text-base font-bold">
            D&apos;après tes réponses
          </h3>
          <button type="button" onClick={restart} className={textButton}>
            <RotateCcw className="w-4 h-4" /> Refaire le test
          </button>
        </div>
        <ul className="mt-2 mb-5 flex flex-wrap gap-2">
          {recap.map(([target, text]) => (
            <li key={target}>
              <button
                type="button"
                onClick={() => edit(target)}
                title="Changer cette réponse"
                className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-left text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 dark:hover:border-sky-400 cursor-pointer"
              >
                {text}
              </button>
            </li>
          ))}
        </ul>

        <ol className="-mx-4 sm:-mx-6">
          {suggestions.slice(0, shown).map((suggestion, position) => (
            <ResultRow key={suggestion.school.id} suggestion={suggestion} rank={position + 1} />
          ))}
        </ol>
        <div className="-mx-4 sm:-mx-6 border-t border-slate-200 dark:border-slate-800">
          {next > 0 && (
            <button
              type="button"
              onClick={() => setShown(shown + PAGE)}
              className="w-full border-b border-slate-200 dark:border-slate-800 p-4 text-sm font-bold text-blue-700 dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              Voir {next > 1 ? `${next} écoles` : "une école"} de plus
            </button>
          )}
          <div className="px-4 sm:px-6 py-5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            <h3 className="font-bold text-slate-900 dark:text-white">Regarde aussi, sans passer par le classement du concours</h3>
            <ul className="space-y-1.5">
              {otherRoutes(answers).map(({ id, title, text }) => (
                <li key={id}>
                  {/* La fenêtre se ferme, et la page descend jusqu'à cette voie. */}
                  <a href={`#voie-${id}`} onClick={() => dialog.current?.close()} className="font-bold text-blue-700 dark:text-sky-300 hover:underline">
                    {title}
                  </a>
                  {" : "}
                  {text.charAt(0).toLowerCase() + text.slice(1)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Dialog>
    );
  }

  const { title, help } = TITLES[question];
  const answered = isAnswered(answers, question);
  return (
    <Dialog
      dialog={dialog}
      title="Quelle école te va le mieux ?"
      help={`Question ${index + 1} sur ${questions.length}`}
      onClose={onClose}
      className="max-w-4xl"
      bodyClassName="py-5 sm:min-h-[23rem]"
      footer={
        <>
          {index > 0 && !editing ? (
            <button type="button" onClick={() => setQuestion(questions[index - 1])} className="rounded-xl px-4 py-3 -ml-4 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              Retour
            </button>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400">Tes réponses restent dans ton navigateur.</p>
          )}
          {/* Un choix unique fait avancer tout seul : le bouton ne sert qu'à garder une réponse déjà donnée. */}
          {(question === "domaines" || question === "lieu" || answered) && (
            <button
              type="button"
              disabled={!answered}
              onClick={() => advance(answers)}
              className="shrink-0 px-6 py-3 rounded-xl text-sm font-bold bg-blue-600 text-white enabled:hover:bg-blue-700 enabled:cursor-pointer disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
            >
              {editing ? "Voir le résultat" : "Suivant"}
            </button>
          )}
        </>
      }
    >
      <div key={question} className="step-in space-y-4">
        <div>
          <h3 ref={focusOnArrival} tabIndex={-1} className="no-ring text-base font-bold">
            {title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">{help}</p>
        </div>

        {question === "domaines" && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-2.5">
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
          <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_13rem] sm:gap-8 items-start">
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
              color={(id) =>
                zones.includes(REGIONS[id].zone) || (answers.zones !== null && zones.length === 0) ? "fill-blue-600 dark:fill-sky-500" : "fill-slate-200 dark:fill-slate-700"
              }
              selected={() => false}
              outline={{ idle: "stroke-white dark:stroke-slate-900 [stroke-width:2]", selected: "" }}
              title={(id) => REGIONS[id].name}
              onSelect={(id) => toggleZone(REGIONS[id].zone)}
            />
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** Test facultatif : un simple lien à côté de la liste des écoles, qui ouvre une fenêtre. */
export default function SchoolQuiz() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={textButton}>
        <Compass className="w-4 h-4" /> Tu hésites ? Fais le test
      </button>
      {open && <QuizDialog onClose={() => setOpen(false)} />}
    </>
  );
}
