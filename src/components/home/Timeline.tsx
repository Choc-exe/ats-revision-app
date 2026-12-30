import React from "react";
import type { Session } from "@/lib/concours";
import { GOAL_LEVEL, type SessionRecord } from "@/lib/srs-storage";

const DAY = 24 * 60 * 60 * 1000;
/** Niveau placé tout en haut du dessin : un peu plus de 100 %, pour laisser de l'air. */
const CEILING = 116;

const short = (date: string) => new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
/** « du 3 au 5 mai 2027 » devient « 3–5 mai », « début mai 2028 » devient « début mai ». */
const compact = (label: string) => label.replace(/^du /, "").replace(" au ", "–").replace(/ \d{4}$/, "");

/** Réponse d'un système du deuxième ordre à un échelon, le dessin du logo : elle dépasse un peu 1, puis s'y pose. */
function stepResponse(t: number, damping = 0.42, pulse = 6.6): number {
  const free = Math.sqrt(1 - damping ** 2);
  return 1 - Math.exp(-damping * pulse * t) * (Math.cos(pulse * free * t) + (damping / free) * Math.sin(pulse * free * t));
}

interface TimelineProps {
  session: Session;
  now: number;
  /** Niveau moyen du programme, aujourd'hui. */
  level: number;
  /** Niveaux enregistrés les jours précédents : [« 2026-12-30 », 33]. */
  levels: [string, number][];
  sessions: SessionRecord[];
  /** Compte à rebours, écrit comme une cote entre aujourd'hui et les écrits. */
  count: string;
  countLabel: string;
  isNew: boolean;
}

/**
 * L'année du concours, dessinée comme le logo : le temps en bas, le niveau en hauteur, la consigne en jaune.
 * Trait plein : le niveau enregistré chaque jour. Pointillés : le chemin qui reste jusqu'aux écrits. Barres : les séances.
 * La mise en page suit la largeur du bloc de l'accueil (`@container/hero`), pas celle de l'écran.
 */
export default function Timeline({ session, now, level, levels, sessions, count, countLabel, isNew }: TimelineProps) {
  const start = new Date(session.schoolStart).getTime();
  const end = new Date(session.end).getTime();
  const at = (date: string | number) => Math.min(100, Math.max(0, (100 * (new Date(date).getTime() - start)) / (end - start)));
  const y = (value: number) => 100 - (100 * value) / CEILING;
  const today = at(now);
  const written = at(session.writtenStart);
  const draw = (list: [number, number][]) => `M${list.map(([px, value]) => `${px.toFixed(2)} ${y(value).toFixed(2)}`).join("L")}`;

  const past = levels
    .filter(([day]) => new Date(day).getTime() >= start && new Date(day).getTime() < now)
    .map(([day, value]): [number, number] => [at(day), value]);
  // Avant le premier niveau enregistré, on ne connaît que la première séance : un trait fin part de là, à zéro.
  const known = past[0] ?? [today, level];
  const began = sessions.length > 0 && sessions[0].date >= start ? at(sessions[0].date) : 100;
  // Le chemin à suivre a la forme du logo : il monte, dépasse un peu la consigne, puis se stabilise avant les écrits.
  const goal = Math.max(GOAL_LEVEL, level);
  const future = Array.from({ length: 49 }, (_, i): [number, number] => [
    today + ((written - today) * i) / 48,
    level + (goal - level) * stepResponse(i / 48),
  ]);

  const work = new Map<number, number>();
  for (const { date, minutes } of sessions) {
    const day = Math.floor((date - start) / DAY);
    if (day >= 0) work.set(day, (work.get(day) ?? 0) + minutes);
  }
  /** Début de la première barre, pour écrire à côté. */
  const first = work.size > 0 ? at(start + Math.min(...work.keys()) * DAY) : 0;
  const steps = [
    { label: "Rentrée", date: short(session.schoolStart), position: 0 },
    ...(session.registrationEnd
      ? [{ label: "Fin des inscriptions", date: short(session.registrationEnd), position: at(session.registrationEnd) }]
      : []),
    { label: "Écrits", date: compact(session.writtenLabel), position: written },
    { label: "Oraux", date: compact(session.oralLabel), position: 100 },
  ];
  const running = now >= start && today < written;
  /** Place entre aujourd'hui et les écrits, en pour cent de la largeur. */
  const room = written - today;
  const over = today >= written;
  /** En début d'année, il n'y a pas la place à gauche du point : le niveau s'écrit au-dessus des pointillés. */
  const early = today < 18;
  /** Le niveau s'écrit au-dessus du point. Près de la consigne, il passe par-dessus la ligne. */
  const high = level > GOAL_LEVEL - (early ? 27 : 18);
  const labelAt =
    high && level < GOAL_LEVEL + 1 ? GOAL_LEVEL + 3 : early ? Math.max(level + 4, level + (isNew ? 0.55 : 0.43) * (goal - level)) : level + 2;
  /** Bon niveau, tôt dans l'année : sur grand écran, il serait caché par le bouton. Il se met à droite du point. */
  const beside = high && today < (level > 72 ? 54 : 36);
  const figure = isNew ? "Départ" : `${Math.round(level)}\u00a0%`;
  const caption = isNew ? "ta courbe commence ici" : "ton niveau moyen";
  const line = { vectorEffect: "non-scaling-stroke" as const };

  return (
    // Sous la consigne, le haut du dessin est vide : il remonte sous le bouton.
    <div
      className={`text-xs h-64 mx-5 sm:mx-7 mb-16 ${high ? "mt-1" : "-mt-16"} @4xl/hero:m-0 @4xl/hero:h-auto @4xl/hero:absolute @4xl/hero:inset-x-7 @4xl/hero:top-5 @4xl/hero:bottom-[4.5rem]`}
    >
      <div className="relative h-full">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden className="absolute inset-0 w-full h-full overflow-visible">
          <path d="M0 100H100" strokeWidth={2} className="stroke-white/50" style={line} />
          {/* La consigne traverse toute la carte. */}
          <path d={`M-20 ${y(GOAL_LEVEL)}H120`} strokeWidth={6} className="stroke-amber-400" style={line} />
        </svg>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="year-draw absolute inset-0 w-full h-full overflow-visible">
          {/* Séances : une barre par jour travaillé, haute d'un quart du dessin pour deux heures. */}
          {[...work].map(([day, minutes]) => {
            const px = at(start + (day + 0.5) * DAY);
            return <path key={day} d={`M${px} 99.4V${99.4 - Math.min(120, minutes) * 0.2}`} strokeWidth={3} strokeLinecap="butt" className="stroke-white/50" style={line} />;
          })}
          {!over && <path d={`M${written} 100V${y(goal)}`} strokeWidth={1.5} className="stroke-white/50" style={line} />}
          {today > 0 && !over && <path d={`M${today} 100V${y(level)}`} strokeWidth={1.5} className="stroke-white/50" style={line} />}
          {today < written && <path d={draw(future)} strokeWidth={5} strokeDasharray="0 11" className="stroke-[#fff]" style={line} />}
          {known[0] - began > 1 && <path d={draw([[began, 0], known])} strokeWidth={2.5} className="stroke-white/70" style={line} />}
          {past.length > 0 && <path d={draw([...past, [today, level]])} strokeWidth={7} className="stroke-[#fff]" style={line} />}
        </svg>

        {/* Sur téléphone, l'étiquette de la consigne évite le point, le niveau et le trait des écrits. */}
        <p
          style={{ top: `${y(GOAL_LEVEL)}%` }}
          className={`absolute leading-snug ${
            !high ? "left-0 -translate-y-full pb-1.5" : level < GOAL_LEVEL && today < 42 ? "right-0 -translate-y-full pb-2.5" : "left-0 pt-2"
          } @xl/hero:left-auto @xl/hero:right-0 @xl/hero:translate-y-0 @xl/hero:pb-0 @xl/hero:pt-2.5 @xl/hero:text-right`}
        >
          <strong className="block">Consigne : {GOAL_LEVEL}&nbsp;%</strong>
          <span className="hidden @4xl/hero:block">dans chaque chapitre</span>
        </p>
        {first > 12 && (
          <p style={{ right: `${100 - first}%` }} className="absolute bottom-0 pr-2.5 pb-1 leading-none whitespace-nowrap">
            tes séances
          </p>
        )}

        {/* Aujourd'hui, et le niveau. Sur une largeur étroite, seul le nombre tient à gauche du point. */}
        <span
          style={{ left: `${today}%`, top: `${y(level)}%` }}
          className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff] border-[5px] border-blue-600 dark:border-blue-900 outline-[3px] outline-[#fff]"
        />
        <p
          style={{ bottom: `${100 - y(labelAt)}%`, ...(early ? { left: `${today}%` } : { right: `${100 - today}%` }) }}
          className={`absolute leading-tight whitespace-nowrap ${early ? "pb-2" : "pr-4 text-right"} ${isNew ? "hidden @4xl/hero:block" : beside ? "@4xl/hero:hidden" : ""}`}
        >
          <strong className="block font-title text-2xl sm:text-3xl font-extrabold tabular-nums">{figure}</strong>
          <span className={early ? "hidden @4xl/hero:block" : today < 33 ? "hidden @xl/hero:block" : "block"}>{caption}</span>
        </p>
        {beside && (
          <p style={{ left: `${today}%`, top: `${y(level)}%` }} className="hidden @4xl/hero:block absolute pl-5 pt-1 leading-none whitespace-nowrap">
            <strong className="font-title text-3xl font-extrabold tabular-nums">{figure}</strong> {!early && caption}
          </p>
        )}

        {/* Compte à rebours, posé sur une ligne de cote. Quand les écrits approchent, il se raccourcit, puis passe derrière eux. */}
        {running && (
          <svg
            aria-hidden
            style={{ left: `${today}%`, width: `${room}%`, top: `${y(9)}%` }}
            className="absolute h-3 -mt-1.5 overflow-visible"
          >
            <svg x="4" overflow="visible">
              <path d="M0 6L12 2.5V9.5Z" className="fill-[#fff]" />
            </svg>
            <line x1="10" x2="100%" y1="6" y2="6" strokeWidth="1.5" className="stroke-[#fff]" transform="translate(-6)" />
            <svg x="100%" overflow="visible">
              <path d="M-4 6L-16 2.5V9.5Z" className="fill-[#fff]" />
            </svg>
          </svg>
        )}
        <p
          style={{
            bottom: `${100 - y(over ? 15 : 12)}%`,
            ...(over ? { right: 0 } : room < 14 ? { left: `${written}%` } : { left: `${today}%`, width: `${room}%` }),
          }}
          className={`absolute leading-none whitespace-nowrap ${over ? "text-right mb-7 @4xl/hero:mb-0" : room < 14 ? "pl-2.5" : now < start ? "pl-14 text-center" : "text-center"}`}
        >
          <strong className={`font-title text-3xl font-extrabold tabular-nums ${over ? "block @4xl/hero:text-5xl" : "@4xl/hero:text-6xl"}`}>{count}</strong>
          <span className={`text-sm font-semibold ${over ? "hidden @4xl/hero:inline" : "ml-1 @4xl/hero:ml-1.5 @4xl/hero:text-base"}`}>
            {over ? (
              countLabel
            ) : room >= 30 ? (
              <>
                {countLabel.split(" ")[0]}
                <span className={now < start ? "" : "hidden @4xl/hero:inline"}> {countLabel.split(" ").slice(1).join(" ")}</span>
              </>
            ) : (
              <>
                <span className="@4xl/hero:hidden">j</span>
                <span className="hidden @4xl/hero:inline">{countLabel.split(" ")[0]}</span>
              </>
            )}
          </span>
        </p>

        {/* Dates du concours */}
        <ol className="absolute top-full inset-x-0 h-10 mt-2">
          {steps.map((step) => (
            <li
              key={step.label}
              style={step.position === 100 ? { right: 0 } : { left: `${step.position}%` }}
              className={`absolute top-0 leading-snug before:absolute before:-top-3.5 before:w-3 before:h-3 before:rounded-full before:border-2 before:border-[#fff] ${
                step.position <= today ? "before:bg-[#fff]" : "before:bg-blue-600 dark:before:bg-blue-900"
              } ${
                step.position === 0
                  ? "before:left-0"
                  : step.position === 100
                    ? "hidden @xl/hero:block text-right before:right-0"
                    : "-translate-x-1/2 text-center whitespace-nowrap before:left-1/2 before:-translate-x-1/2"
              }`}
            >
              <span className="block font-bold">{step.date}</span>
              <span className="block">{step.label}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
