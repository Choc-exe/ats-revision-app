import React, { useLayoutEffect, useRef } from "react";
import { ArrowRight, Cloud, Download, Mic, MonitorDown, Square } from "lucide-react";
import type { VoicePlace } from "@/lib/voice";
import { LOCAL_SIZE } from "@/lib/voice-local";
import { onlineIsBetter } from "@/lib/voice-online";
import { BEFORE, type Speech } from "./useSpeech";

const button =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 cursor-pointer";
const main =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-bold text-white cursor-pointer";
const second =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-blue-500 px-4 py-2 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer";
const active = "border-blue-400 dark:border-sky-600 bg-blue-50/60 dark:bg-sky-950/30";
/** De quoi garder la question visible au-dessus quand la page défile jusqu'ici. */
const margins = "scroll-mt-64 scroll-mb-40";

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

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Langue du correcteur d'orthographe. */
  lang: string;
  placeholder?: string;
  className?: string;
}

/** Zone de texte qui grandit avec son contenu. Le texte dicté s'y ajoute sans déplacer le curseur. */
export function TextField({ label, value, onChange, lang, placeholder, className = "" }: TextFieldProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const caret = useRef({ typed: value, start: 0, end: 0 });
  const remember = ({ selectionStart, selectionEnd }: HTMLTextAreaElement) => Object.assign(caret.current, { start: selectionStart, end: selectionEnd });
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    // Les navigateurs récents ajustent la hauteur seuls (« field-sizing »).
    if (!CSS.supports("field-sizing", "content")) {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    }
    const { typed, start, end } = caret.current;
    if (value !== typed && document.activeElement === element) element.setSelectionRange(start, end);
    caret.current.typed = value;
  }, [value]);
  return (
    <textarea
      ref={field}
      rows={1}
      aria-label={label}
      lang={lang}
      maxLength={5000}
      placeholder={placeholder}
      value={value}
      onSelect={(event) => remember(event.currentTarget)}
      onChange={(event) => {
        remember(event.currentTarget);
        caret.current.typed = event.currentTarget.value;
        onChange(event.currentTarget.value);
      }}
      className={`field-sizing-content block w-full resize-none bg-transparent leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none ${className}`}
    />
  );
}

/** Première fois : où la voix devient du texte, avant d'ouvrir le micro. */
export function VoiceChoice({ speech }: { speech: Speech }) {
  const { places, downloaded, progress, accept, stop, asking, lang } = speech;
  const size = `${LOCAL_SIZE} à télécharger pour ${lang === "fr" ? "le français" : "l'anglais"}, une seule fois.`;
  const choices: { place: VoicePlace; label: string; icon: typeof Mic; help: string }[] = [
    { place: "local", label: "Sur mon appareil", icon: MonitorDown, help: `Le son n'est envoyé nulle part. ${downloaded ? "" : size}` },
    { place: "online", label: "Par internet", icon: Cloud, help: "Rien à télécharger. Le son part chez l'éditeur de ton navigateur : Google, Microsoft ou Apple." },
  ];
  // La façon conseillée vient en premier, avec le seul bouton bleu.
  const advised = places.length > 1 && onlineIsBetter();
  if (advised) choices.reverse();
  const cancel = (
    <button type="button" onClick={stop} className="text-sm font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
      Annuler
    </button>
  );
  const box = `rounded-xl border ${active} space-y-3 p-3 sm:p-4 text-sm text-slate-700 dark:text-slate-300`;

  if (progress !== null) {
    const percent = Math.floor(100 * progress);
    return (
      <div className={box}>
        <p className="flex justify-between gap-4 font-bold text-slate-900 dark:text-white">
          <span>{percent < 100 ? "Téléchargement" : "Préparation…"}</span>
          <span className="tabular-nums">{percent}&nbsp;%</span>
        </p>
        <div role="progressbar" aria-label="Téléchargement" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-slate-200 dark:bg-slate-700">
          <div className="h-full rounded-full bg-blue-600 dark:bg-sky-500 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        {asking !== BEFORE && <p>Tu peux mettre le chrono en pause en attendant.</p>}
        {cancel}
      </div>
    );
  }
  if (places.length === 1) {
    const [place] = places;
    return (
      <div className={box}>
        <p>
          <strong className="block font-bold text-slate-900 dark:text-white">Ta voix devient du texte</strong>
          {place === "local" ? `Tout se passe sur ton appareil : le son n'est envoyé nulle part. ${downloaded ? "" : `Il y a ${size}`}` : choices[1].help}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={() => accept(place)} className={main}>
            {place === "local" && !downloaded ? <Download className="w-4 h-4 shrink-0" /> : <Mic className="w-4 h-4 shrink-0" />}
            {place === "local" && !downloaded ? "Télécharger" : "Activer le micro"}
          </button>
          {cancel}
        </div>
      </div>
    );
  }
  return (
    <div className={box}>
      <p>
        <strong className="block font-bold text-slate-900 dark:text-white">Où ta voix devient-elle du texte ?</strong>
        Ce site ne reçoit ni le son ni le texte.
      </p>
      <ul className="space-y-2.5">
        {choices.map(({ place, label, icon: Icon, help }) => (
          <li key={place} className="grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-1">
            <button type="button" onClick={() => accept(place)} className={advised && place === "local" ? second : main}>
              <Icon className="w-4 h-4 shrink-0" /> {label}
            </button>
            <span>
              {advised && place === "online" && <strong className="font-bold text-slate-900 dark:text-white">Conseillé : moins d&apos;erreurs en général. </strong>}
              {help}
            </span>
          </li>
        ))}
      </ul>
      {cancel}
    </div>
  );
}

interface AnswerProps {
  /** Identifiant de la question. */
  id: string;
  /** Nom de la question, pour le lecteur d'écran. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  speech: Speech;
  /** Mots qui font passer à la question suivante. */
  command: string;
  /** Absent pour la dernière question. */
  onNext?: () => void;
}

/** Réponse à une question pendant le passage : écrite au clavier, ou dite et écrite en direct. */
export default function Answer({ id, label, value, onChange, speech, command, onNext }: AnswerProps) {
  const listening = speech.target === id;
  const live = speech.live?.key === id ? speech.live.text : "";
  return (
    <div data-answer={id} className={`basis-full min-w-0 space-y-2.5 ${margins}`}>
      <div
        className={`rounded-xl border p-1.5 ${
          listening ? active : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950/40 focus-within:border-blue-500 dark:focus-within:border-sky-400"
        }`}
      >
        <div className="flex items-end gap-2">
          <div className="relative min-w-0 flex-1 px-2 py-1">
            <TextField
              label={`Ta réponse : ${label}`}
              lang={speech.lang}
              value={value}
              onChange={onChange}
              placeholder={live ? "" : listening ? "Parle : ton texte s'écrit ici." : "Ta réponse"}
              // Encore vide : les premiers mots s'affichent à la place du champ, sans ligne blanche au-dessus.
              className={`text-base ${live && !value ? "absolute inset-0 px-2 py-1" : ""}`}
            />
            {live && <p className="break-words text-base leading-relaxed text-slate-500 dark:text-slate-400">{live}</p>}
          </div>
          {!listening && speech.places.length > 0 && (
            <button type="button" aria-label={`Parler, ${label}`} onClick={() => speech.speak(id)} className={button}>
              <Mic className="w-4 h-4 text-blue-600 dark:text-sky-400" /> Parler
            </button>
          )}
        </div>
        {listening && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-blue-200 dark:border-sky-900 px-2 pt-2 pb-0.5">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Listening hearing={speech.hearing} />
              {speech.hearing && onNext && <span className="max-sm:hidden text-xs text-slate-600 dark:text-slate-400">Dis « {command} » pour avancer.</span>}
            </span>
            <span className="flex flex-wrap gap-1.5">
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
            </span>
          </div>
        )}
      </div>
      {speech.asking === id && <VoiceChoice speech={speech} />}
      {speech.error?.key === id && (
        <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">
          {speech.error.text}
        </p>
      )}
    </div>
  );
}
