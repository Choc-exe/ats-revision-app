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
  /** En début d'année, il n'y a pas la place à gauche du point : le niveau s'écrit au-dessus de lui. */
  const early = today < 18;
  /**
   * Où écrire le niveau sur un dessin de « width » pixels. En début d'année, il passe au-dessus des pointillés :
   * « above » est la hauteur du chemin au bout du nombre. Près de la consigne, il saute par-dessus la ligne (« high »).
   */
  const place = (width: number) => {
    const tip = (level < 9.5 ? 42 : 56) - Math.min(28, (today * width) / 100);
    const above = level + (goal - level) * stepResponse((100 * tip) / (room * width));
    const high = early ? above > GOAL_LEVEL - 19 : level > GOAL_LEVEL - 18;
    return { high, at: high && level < GOAL_LEVEL + 1 ? GOAL_LEVEL + 3 : early ? Math.max(level + 4, above) : level + 2 };
  };
  const phone = place(300);
  const wide = place(515);
  const figure = isNew ? "Départ" : `${Math.round(level)}\u00a0%`;
  const caption = isNew ? "ta courbe commence ici" : "ton niveau moyen";
  /** « jours » ou « jour ». */
  const unit = countLabel.split(" ")[0];
  const line = { vectorEffect: "non-scaling-stroke" as const };

  return (
    // Sous la consigne, le haut du dessin est vide : il remonte sous le bouton. Le dessin s'étire si le volet de droite est plus haut.
    <div className={`relative flex-1 min-h-64 mx-5 sm:mx-7 mb-16 text-xs ${phone.high ? "mt-1" : "-mt-16"} ${wide.high ? "@min-[35rem]/hero:mt-1" : "@min-[35rem]/hero:-mt-16"}`}>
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

      {/* L'étiquette de la consigne évite le point, le niveau et le trait des écrits. */}
      <p
        style={{ top: `${y(GOAL_LEVEL)}%` }}
        className={`absolute leading-snug font-bold ${
          !phone.high
            ? "left-0 -translate-y-full pb-1.5"
            : level >= GOAL_LEVEL || today >= 42
              ? "left-0 pt-2"
              : `right-0 -translate-y-full pb-2.5 ${wide.high ? "" : "@min-[35rem]/hero:right-auto @min-[35rem]/hero:left-0 @min-[35rem]/hero:pb-1.5"}`
        }`}
      >
        Consigne : <span className={phone.high ? "" : "block @min-[35rem]/hero:inline"}>{GOAL_LEVEL}&nbsp;%</span>
      </p>
      {first > 12 && (
        <p style={{ right: `${100 - first}%` }} className="absolute bottom-0 pr-2.5 pb-1 leading-none whitespace-nowrap">
          tes séances
        </p>
      )}

      {/* Aujourd'hui, et le niveau. En début d'année ou sur une largeur étroite, seul le nombre a la place. */}
      <span
        style={{ left: `${today}%`, top: `${y(level)}%` }}
        className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff] border-[5px] border-blue-600 dark:border-blue-900 outline-[3px] outline-[#fff]"
      />
      {!(isNew && early) && (
        <p
          style={
            {
              "--at": `${100 - y(phone.at)}%`,
              "--at-wide": `${100 - y(wide.at)}%`,
              left: early ? `max(0px, ${today}% - 1.75rem)` : "auto",
              right: early ? "auto" : `${100 - today}%`,
            } as React.CSSProperties
          }
          className={`absolute bottom-(--at) @min-[35rem]/hero:bottom-(--at-wide) leading-tight whitespace-nowrap ${early ? "pb-2" : "pr-4 text-right"} ${isNew ? "hidden @min-[35rem]/hero:block" : ""}`}
        >
          <strong className={`block text-2xl font-extrabold tracking-tight tabular-nums ${early ? "" : "sm:text-3xl"}`}>{figure}</strong>
          {!early && <span className={today < 33 ? "hidden @min-[35rem]/hero:block" : "block"}>{caption}</span>}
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
          // Parti de très bas, le chemin en pointillés passe à cette hauteur : le nombre se décale.
          ...(room >= 14 && level < 22 ? { paddingLeft: `${0.2 * room}%` } : {}),
        }}
        className={`absolute leading-none whitespace-nowrap ${over ? "text-right mb-7" : room < 14 ? "pl-2.5" : "text-center"}`}
      >
        <strong className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${over ? "block" : ""}`}>{count}</strong>
        <span className={`text-sm font-semibold ${over ? "hidden @min-[35rem]/hero:inline" : "ml-1"}`}>
          {over || now < start ? (
            countLabel
          ) : room >= 30 ? (
            unit
          ) : (
            <>
              <span className="@min-[35rem]/hero:hidden">j</span>
              <span className="hidden @min-[35rem]/hero:inline">{unit}</span>
            </>
          )}
        </span>
      </p>

      {/* Dates du concours */}
      <ol className="absolute top-full inset-x-0 h-10 mt-3">
        {steps.map((step) => (
          <li
            key={step.label}
            style={step.position === 100 ? { right: 0 } : { left: `${step.position}%` }}
            className={`absolute top-0 leading-snug before:absolute before:-top-4.5 before:w-3 before:h-3 before:rounded-full before:border-2 before:border-[#fff] ${
              step.position <= today ? "before:bg-[#fff]" : "before:bg-blue-600 dark:before:bg-blue-900"
            } ${
              step.position === 0
                ? `before:left-0 ${today < 3 && level < 8 ? "before:hidden" : ""}`
                : step.position === 100
                  ? "hidden @min-[35rem]/hero:block text-right before:right-0"
                  : "-translate-x-1/2 text-center whitespace-nowrap before:left-1/2 before:-translate-x-1/2"
            }`}
          >
            <span className="block font-bold">{step.date}</span>
            <span className="block">{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
