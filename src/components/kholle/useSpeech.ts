"use client";

import { useEffect, useRef, useState } from "react";
import { readKholle, saveKholle } from "@/lib/kholle-choice";
import { explain, type VoiceLang, type VoicePlace, type VoiceProblem, type VoiceSession } from "@/lib/voice";
import { askMicro, cancelVoice, canListenLocally, isDownloaded, listenLocally, prepareVoice, releaseVoice } from "@/lib/voice-local";
import { canListenOnline, listenOnline } from "@/lib/voice-online";

/** Le micro peut se régler avant l'oral, sans question. */
export const BEFORE = "avant";

export interface Speech {
  lang: VoiceLang;
  /** Façons d'écrire la voix dans ce navigateur. Vide : il reste le clavier. */
  places: VoicePlace[];
  place: VoicePlace | undefined;
  /** Vrai si le modèle de la langue est déjà sur l'appareil. */
  downloaded: boolean;
  /** Question écoutée, ou null si le micro est coupé. */
  target: string | null;
  /** Vrai quand le micro est ouvert, et plus seulement demandé. */
  hearing: boolean;
  /** Mots en cours, qui peuvent encore changer. */
  live: { key: string; text: string } | null;
  /** Question pour laquelle il faut d'abord choisir où la voix devient du texte. */
  asking: string | null;
  /** Part du téléchargement, entre 0 et 1. */
  progress: number | null;
  error: { key: string; text: string } | null;
  /** Écoute, et écrit sous cette question. */
  speak: (key: string) => void;
  /** Ouvre le choix, même s'il est déjà fait. */
  ask: (key: string) => void;
  accept: (place: VoicePlace) => void;
  stop: () => void;
}

/** Écrit ce que l'élève dit. `onPhrase` reçoit chaque phrase finie, avec sa question. `started` : l'oral a commencé. */
export function useSpeech(lang: VoiceLang, started: boolean, onPhrase: (key: string, text: string) => void): Speech {
  const [places] = useState(() => [...(canListenLocally() ? ["local" as const] : []), ...(canListenOnline() ? ["online" as const] : [])]);
  const [saved, setSaved] = useState(() => readKholle().voice);
  const [downloaded, setDownloaded] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [hearing, setHearing] = useState(false);
  const [live, setLive] = useState<Speech["live"]>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<Speech["error"]>(null);
  const place = saved && places.includes(saved) ? saved : undefined;

  /** Écoute ouverte. « keys » donne la question de chaque partie de l'écoute. */
  const active = useRef<{ session: VoiceSession; keys: string[] } | null>(null);
  /** Phrase en train d'être rangée : « question suivante », dit à voix haute, change la question de sa partie. */
  const handling = useRef<{ keys: string[]; part: number } | null>(null);
  const wish = useRef<string | null>(null);
  const callback = useRef(onPhrase);
  callback.current = onPhrase;

  useEffect(() => {
    isDownloaded(lang).then(setDownloaded);
  }, [lang]);
  // Le modèle se prépare pendant que l'élève cherche : il est prêt au passage.
  const ready = place === "local" && downloaded;
  useEffect(() => {
    if (started && ready) prepareVoice(lang).catch(() => setDownloaded(false));
  }, [lang, ready, started]);
  useEffect(
    () => () => {
      wish.current = null;
      active.current?.session.abort();
      active.current = null;
      releaseVoice();
    },
    []
  );

  const choose = (next: VoicePlace | undefined) => {
    setSaved(next);
    saveKholle({ voice: next });
  };
  const ask = (key: string) => {
    wish.current = key;
    setError(null);
    setAsking(key);
  };
  const fail = (key: string, problem: VoiceProblem) => {
    setError({ key, text: explain(problem) });
    if (problem === "download") setDownloaded(false);
    // Cette façon d'écrire ne marche pas ici : le prochain essai redemande.
    if (problem === "service" || problem === "engine") choose(undefined);
  };

  const listen = (key: string, where: VoicePlace) => {
    const keys = [key];
    wish.current = null;
    setAsking(null);
    setTarget(key);
    const session = (where === "local" ? listenLocally : listenOnline)(lang, {
      onOpen: () => active.current?.session === session && setHearing(true),
      onWords: (text, final, part) => {
        if (!final) return setLive(text ? { key: keys[part], text } : null);
        setLive(null);
        handling.current = { keys, part };
        callback.current(keys[part], text);
        return void (handling.current = null);
      },
      onEnd: (problem) => {
        setLive((now) => (now && keys.includes(now.key) ? null : now));
        if (active.current?.session === session) {
          active.current = null;
          setTarget(null);
          setHearing(false);
        }
        if (problem) fail(keys[keys.length - 1], problem);
      },
    });
    active.current = { session, keys };
  };

  const speak = (key: string) => {
    setError(null);
    const now = active.current;
    if (handling.current) {
      const { keys, part } = handling.current;
      keys[part] = key;
      // Derniers mots après « Arrêter » : ils changent de question, mais le micro ne se rouvre pas.
      return now?.keys === keys ? setTarget(key) : undefined;
    }
    if (!now) return place === "online" || ready ? listen(key, place!) : ask(key);
    now.keys.push(key);
    now.session.cut();
    return setTarget(key);
  };

  const accept = async (where: VoicePlace) => {
    const key = wish.current;
    if (!key) return;
    setError(null);
    if (where === "local" && !downloaded) {
      setProgress(0);
      const done = await prepareVoice(lang, setProgress).then(
        () => true,
        () => false
      );
      setProgress(null);
      setDownloaded(done);
      if (wish.current !== key) return;
      if (!done) return setError({ key, text: explain("download") });
    }
    choose(where);
    if (key !== BEFORE) return listen(key, where);
    const problem = await askMicro();
    setAsking(null);
    if (problem) setError({ key, text: explain(problem) });
  };

  const stop = () => {
    const now = active.current;
    active.current = null;
    wish.current = null;
    setTarget(null);
    setHearing(false);
    setAsking(null);
    if (progress !== null) cancelVoice();
    // Les derniers mots arrivent après l'arrêt : ils restent sous la question où ils ont été dits.
    now?.session.stop();
  };

  return { lang, places, place, downloaded, target, hearing, live, asking, progress, error, speak, ask, accept, stop };
}
