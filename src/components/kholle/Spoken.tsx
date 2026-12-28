import React from "react";
import { ArrowRight, Cloud, Mic, MonitorDown, Square, Trash2 } from "lucide-react";
import type { VoicePlace } from "@/lib/kholle-choice";
import type { Speech } from "./useSpeech";

const button =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 enabled:hover:border-blue-500 enabled:cursor-pointer disabled:opacity-60";
const main =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white enabled:hover:bg-blue-700 enabled:cursor-pointer disabled:opacity-60";
const panel = "order-last basis-full min-w-0 rounded-xl border p-3 sm:p-4";
/** De quoi garder la question visible au-dessus quand la page défile jusqu'ici. */
const margins = "scroll-mt-64 scroll-mb-40";
const active = "border-blue-400 dark:border-sky-600 bg-blue-50/60 dark:bg-sky-950/30";

/** « J'écoute », avec un point qui bat tant que le micro est ouvert. */
export function Listening({ hearing }: { hearing: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-bold text-blue-700 dark:text-sky-300">
      <span aria-hidden className="relative h-2.5 w-2.5 shrink-0">
        {hearing && <span className="absolute inset-0 rounded-full bg-blue-500 dark:bg-sky-400 opacity-75 animate-ping motion-reduce:hidden" />}
        <span className={`absolute inset-0 rounded-full ${hearing ? "bg-blue-600 dark:bg-sky-400" : "bg-slate-400"}`} />
      </span>
      {hearing ? "J'écoute" : "Ouverture du micro…"}
    </span>
  );
}

/** Première fois : ce que devient la voix, avant d'ouvrir le micro. */
function VoiceChoice({ id, speech }: { id: string; speech: Speech }) {
  const { offer, accept, stop } = speech;
  if (!offer) return null;
  const loading = offer.local === "downloading";
  const choices: { place: VoicePlace; label: string; icon: typeof Mic; help: string }[] = [];
  if (offer.local === "downloadable" || loading)
    choices.push({
      place: "local",
      label: loading ? "Téléchargement…" : "Sur mon appareil",
      icon: MonitorDown,
      help: "Le son n'est pas envoyé. À télécharger une seule fois : environ 60 Mo avec Chrome.",
    });
  if (offer.local !== "available" && offer.online && choices.length > 0)
    choices.push({ place: "online", label: "Par internet", icon: Cloud, help: "Tout de suite. Le son part chez l'éditeur du navigateur : Google, Microsoft ou Apple." });

  return (
    <div data-said={id} className={`${panel} ${active} ${margins} space-y-3 text-sm text-slate-700 dark:text-slate-300`}>
      <p>
        <strong className="block font-bold text-slate-900 dark:text-white">Ton navigateur écrit ce que tu dis</strong>
        {choices.length > 0
          ? "Choisis où. Ce site, lui, ne reçoit ni le son ni le texte."
          : offer.local === "available"
            ? "Il le fait sur ton appareil : le son n'est pas envoyé sur internet."
            : "Pour cela, il peut envoyer le son à son éditeur : Google, Microsoft ou Apple. Ce site, lui, ne reçoit ni le son ni le texte."}
      </p>
      {choices.length > 0 && (
        <ul className="space-y-2.5">
          {choices.map(({ place, label, icon: Icon, help }) => (
            <li key={place} className="grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-1">
              <button type="button" disabled={place === "local" && loading} onClick={() => accept(place)} className={main}>
                <Icon className="w-4 h-4 shrink-0" /> {label}
              </button>
              <span>{help}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {choices.length === 0 && (
          <button type="button" onClick={() => accept(offer.local === "available" ? "local" : "online")} className={main}>
            <Mic className="w-4 h-4 shrink-0" /> Activer le micro
          </button>
        )}
        <button type="button" onClick={stop} className="text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
          Annuler
        </button>
      </div>
    </div>
  );
}

interface SpokenProps {
  /** Identifiant de la question. */
  id: string;
  /** Ce qui a déjà été dit. */
  text?: string;
  speech: Speech;
  /** Mots qui font passer à la question suivante. */
  command: string;
  /** Absent pour la dernière question. */
  onNext?: () => void;
  onClear: () => void;
}

/** Sous une question, pendant le passage : le bouton « Parler », puis ce que l'élève dit, écrit en direct. */
export default function Spoken({ id, text, speech, command, onNext, onClear }: SpokenProps) {
  const listening = speech.target === id;
  const live = speech.live?.key === id ? speech.live.text : "";
  const problem = speech.error?.key === id && (
    <p role="alert" className="order-last basis-full text-sm font-semibold text-red-700 dark:text-red-300">
      {speech.error.text}
    </p>
  );

  if (speech.asking === id)
    return (
      <>
        <VoiceChoice id={id} speech={speech} />
        {problem}
      </>
    );
  if (!listening && !text && !live)
    return (
      <>
        <button type="button" onClick={() => speech.speak(id)} className={button}>
          <Mic className="w-4 h-4 text-blue-600 dark:text-sky-400" /> Parler
        </button>
        {problem}
      </>
    );
  return (
    <>
      <div data-said={id} className={`${panel} ${margins} ${listening ? active : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {listening ? <Listening hearing={speech.hearing} /> : <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Ce que tu as dit</span>}
          <span className="flex flex-wrap gap-1.5">
            {listening ? (
              <>
                {onNext && (
                  <button type="button" onClick={onNext} className={button}>
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>
                      <span className="max-sm:sr-only">Question </span>
                      <span className="inline-block max-sm:first-letter:uppercase">suivante</span>
                    </span>
                  </button>
                )}
                <button type="button" onClick={speech.stop} className={button}>
                  <Square className="w-3 h-3 fill-current" /> Arrêter
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => speech.speak(id)} className={button}>
                  <Mic className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" /> Continuer
                </button>
                <button type="button" onClick={onClear} className={button}>
                  <Trash2 className="w-3.5 h-3.5" /> Effacer
                </button>
              </>
            )}
          </span>
        </div>
        {text || live ? (
          <p className="mt-2 whitespace-pre-line break-words text-base leading-relaxed text-slate-900 dark:text-white">
            {text}
            {text && live && "\n"}
            {live && <span className="text-slate-500 dark:text-slate-400">{live}</span>}
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {speech.hearing
              ? `Parle : ton texte s'écrit ici.${onNext ? ` Dis « ${command} » pour passer à la suite.` : ""}`
              : "Autorise le micro si ton navigateur te le demande."}
          </p>
        )}
      </div>
      {problem}
    </>
  );
}
