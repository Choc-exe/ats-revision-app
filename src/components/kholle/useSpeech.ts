"use client";

import { useEffect, useRef, useState } from "react";
import { readKholle, saveKholle, type VoicePlace } from "@/lib/kholle-choice";

/** État de la langue à télécharger pour écrire la voix sur l'appareil. */
type Pack = "available" | "downloadable" | "downloading" | "unavailable";
interface PackQuery {
  langs: string[];
  processLocally: boolean;
  quality: "dictation";
}

/** La reconnaissance vocale du navigateur (Web Speech API), absente des types de TypeScript. */
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
interface RecognizerType {
  new (): Recognizer;
  available?: (query: PackQuery) => Promise<Pack>;
  install?: (query: PackQuery) => Promise<boolean>;
}

function recognizerType(): RecognizerType | undefined {
  const { SpeechRecognition, webkitSpeechRecognition } = window as { SpeechRecognition?: RecognizerType; webkitSpeechRecognition?: RecognizerType };
  return SpeechRecognition ?? webkitSpeechRecognition;
}

const query = (lang: string, processLocally: boolean): PackQuery => ({ langs: [lang], processLocally, quality: "dictation" });

export interface Offer {
  local: Pack;
  online: boolean;
}

/**
 * D'autres navigateurs tirés de Chrome (Opera, Brave…) ont les fonctions sans le service :
 * demander ce qu'ils savent faire sur l'appareil peut fermer l'onglet.
 */
function knowsPacks(): boolean {
  const { userAgentData } = navigator as { userAgentData?: { brands: { brand: string }[] } };
  return !userAgentData || userAgentData.brands.some(({ brand }) => brand === "Google Chrome" || brand === "Microsoft Edge");
}

/** Ce que le navigateur propose dans cette langue. Safari et les anciens navigateurs ne le disent pas : tout passe par internet. */
async function explore(lang: string): Promise<Offer> {
  const Type = recognizerType();
  if (!Type?.available || !knowsPacks()) return { local: "unavailable", online: true };
  const late = new Promise<Pack>((resolve) => setTimeout(() => resolve("unavailable"), 2000));
  const ask = async (local: boolean): Promise<Pack> => {
    try {
      return await Promise.race([Type.available!(query(lang, local)), late]);
    } catch {
      return "unavailable";
    }
  };
  const [local, anywhere] = await Promise.all([ask(true), ask(false)]);
  return { local, online: local === "unavailable" || anywhere === "available" };
}

function explain(code: string, place: VoicePlace): string {
  if (code === "not-allowed") return "Le micro est bloqué. Autorise-le avec l'icône à gauche de l'adresse du site, puis réessaie.";
  if (code === "audio-capture") return "Aucun micro trouvé. Branche ou active un micro, puis réessaie.";
  if (code === "install") return "Le téléchargement n'a pas marché. Réessaie, ou passe par internet.";
  if (place === "local") return "Ton navigateur n'arrive pas à écrire ta voix sur cet appareil. Réessaie par internet.";
  if (code === "service-not-allowed")
    return "Ton navigateur refuse d'écrire ta voix. Sur iPhone ou Mac, active la dictée ou Siri dans les réglages. Sinon, essaie avec Chrome ou Edge.";
  return "Ton navigateur n'arrive pas à écrire ta voix. Vérifie ta connexion, ou essaie avec Chrome ou Edge.";
}

export interface Speech {
  /** Faux si le navigateur ne sait pas écrire la voix. */
  supported: boolean;
  /** Question écoutée, ou null si le micro est coupé. */
  target: string | null;
  /** Vrai quand le micro est ouvert, et plus seulement demandé. */
  hearing: boolean;
  /** Mots en cours, que le navigateur peut encore corriger. */
  live: { key: string; text: string } | null;
  /** Question pour laquelle il faut d'abord choisir où la voix est traitée. */
  asking: string | null;
  offer: Offer | null;
  /** Choix déjà fait. */
  place: VoicePlace | undefined;
  error: { key: string; text: string } | null;
  /** Écoute, et écrit sous cette question. */
  speak: (key: string) => void;
  accept: (place: VoicePlace) => void;
  /** Oublie le choix : il sera demandé au prochain « Parler ». */
  forget: () => void;
  stop: () => void;
}

/** Écrit ce que l'élève dit. `onPhrase` reçoit chaque phrase finie, avec la question où elle a commencé. */
export function useSpeech(lang: string, onPhrase: (key: string, text: string) => void): Speech {
  const [supported] = useState(() => recognizerType() !== undefined);
  const [target, setTarget] = useState<string | null>(null);
  const [hearing, setHearing] = useState(false);
  const [live, setLive] = useState<Speech["live"]>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [place, setPlace] = useState(() => readKholle().voice);
  const [error, setError] = useState<Speech["error"]>(null);

  /** Écoute en cours, et de quoi la terminer si le navigateur oublie de prévenir. */
  const session = useRef<{ recognizer: Recognizer; close: () => void } | null>(null);
  const wanted = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Question où iront les prochains mots, et question où la phrase en cours a commencé. */
  const current = useRef<string | null>(null);
  const begun = useRef<string | null>(null);
  const wish = useRef<string | null>(null);
  const where = useRef<VoicePlace>("online");
  const failures = useRef(0);
  const localFails = useRef(false);
  const callback = useRef(onPhrase);
  callback.current = onPhrase;

  /** Ferme le micro même si le navigateur tarde ou oublie de prévenir : cela arrive sur iPhone. */
  const closeSoon = () => {
    const open = session.current;
    setTimeout(() => {
      if (!open || session.current !== open) return;
      open.recognizer.abort();
      open.close();
    }, 2000);
  };

  const fail = (code: string) => {
    wanted.current = false;
    setTarget(null);
    closeSoon();
    setError({ key: current.current ?? "", text: explain(code, where.current) });
    if (where.current === "local" && code !== "not-allowed" && code !== "audio-capture") {
      localFails.current = true;
      choose(undefined);
    }
  };

  const choose = (next: VoicePlace | undefined) => {
    setPlace(next);
    saveKholle({ voice: next });
  };

  const run = () => {
    const Type = recognizerType();
    if (!Type) return;
    const recognizer = new Type();
    const opened = Date.now();
    let heard = false;
    /** Le navigateur n'a pas pu joindre son service. */
    let lost = false;
    let written = 0;
    let pending = "";
    recognizer.lang = lang;
    recognizer.interimResults = true;
    // Sur Android, l'écoute continue répète les phrases : le navigateur en écoute une, puis on relance.
    recognizer.continuous = !/android/i.test(navigator.userAgent);
    if ("processLocally" in recognizer) recognizer.processLocally = where.current === "local";

    const write = (text: string) => {
      const key = begun.current ?? current.current;
      begun.current = null;
      if (key && text.trim()) callback.current(key, text.trim());
    };
    // Certains navigateurs ne répondent jamais. Tant que l'élève n'a pas autorisé le micro, on attend.
    const watch = setInterval(async () => {
      const allowed = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => undefined);
      if (allowed?.state !== "granted" || session.current?.recognizer !== recognizer) return;
      clearInterval(watch);
      if (wanted.current) fail("network");
    }, 6000);
    const close = () => {
      clearInterval(watch);
      if (session.current?.recognizer !== recognizer) return;
      session.current = null;
      recognizer.onresult = recognizer.onerror = recognizer.onend = null;
      setLive(null);
      // Derniers mots entendus, que le navigateur n'a pas eu le temps de confirmer.
      write(pending);
      if (wanted.current) {
        failures.current = heard || (!lost && Date.now() - opened > 3000) ? 0 : failures.current + 1;
        if (failures.current > 4) fail("network");
      }
      if (!wanted.current) setHearing(false);
      // Le navigateur coupe l'écoute après un silence ou une phrase : on la relance, moins vite si cela échoue.
      else retry.current = setTimeout(run, 100 * 2 ** failures.current);
    };

    recognizer.onstart = () => {
      clearInterval(watch);
      setHearing(true);
    };
    recognizer.onresult = ({ results }) => {
      heard = true;
      while (written < results.length && results[written].isFinal) write(results[written++][0].transcript);
      pending = "";
      for (let index = written; index < results.length; index++) pending += results[index][0].transcript;
      if (pending.trim()) begun.current ??= current.current;
      setLive(pending.trim() && begun.current ? { key: begun.current, text: pending.trim() } : null);
    };
    recognizer.onerror = ({ error: code }) => {
      // Silence, coupure du réseau ou arrêt demandé : la fin de l'écoute suit, et elle est relancée s'il le faut.
      lost = code === "network";
      if (!["no-speech", "aborted", "network"].includes(code)) fail(code);
    };
    recognizer.onend = close;
    session.current = { recognizer, close };
    try {
      recognizer.start();
    } catch {
      fail("network");
      close();
    }
  };

  const begin = (key: string, next: VoicePlace) => {
    wish.current = null;
    setAsking(null);
    current.current = key;
    where.current = next;
    failures.current = 0;
    wanted.current = true;
    setTarget(key);
    // Si l'écoute précédente n'est pas finie, sa fin lance celle-ci.
    if (!session.current) run();
  };

  const speak = (key: string) => {
    setError(null);
    if (wanted.current) {
      current.current = key;
      setTarget(key);
      return;
    }
    if (place === "online") return begin(key, place);
    wish.current = key;
    setOffer(null);
    explore(lang).then((found) => {
      if (wish.current !== key) return;
      if (localFails.current) setOffer({ local: "unavailable", online: true });
      else if (place === "local" && found.local === "available") return begin(key, place);
      else setOffer(found);
      setAsking(key);
    });
  };

  const accept = (next: VoicePlace) => {
    const key = wish.current;
    if (!key) return;
    setError(null);
    if (next === "online" || offer?.local === "available") {
      choose(next);
      begin(key, next);
      return;
    }
    setOffer((found) => found && { ...found, local: "downloading" });
    (recognizerType()?.install?.(query(lang, true)) ?? Promise.resolve(false))
      .catch(() => false)
      .then((done) => {
        if (wish.current !== key) return;
        if (done) {
          choose(next);
          begin(key, next);
        } else {
          setOffer((found) => found && { ...found, local: "downloadable" });
          setError({ key, text: explain("install", next) });
        }
      });
  };

  const stop = () => {
    wanted.current = false;
    wish.current = null;
    clearTimeout(retry.current);
    setTarget(null);
    setAsking(null);
    const open = session.current;
    if (!open) return setHearing(false);
    // Les derniers mots arrivent après l'arrêt : ils restent sous la question où ils ont été dits.
    begun.current ??= current.current;
    open.recognizer.stop();
    closeSoon();
  };

  useEffect(
    () => () => {
      wanted.current = false;
      wish.current = null;
      clearTimeout(retry.current);
      const open = session.current;
      session.current = null;
      open?.recognizer.abort();
      open?.close();
    },
    []
  );

  return { supported, target, hearing, live, asking, offer, place, error, speak, accept, forget: () => choose(undefined), stop };
}
