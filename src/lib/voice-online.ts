import type { VoiceEvents, VoiceLang, VoiceProblem, VoiceSession } from "@/lib/voice";

/** La reconnaissance vocale du navigateur (Web Speech API), absente des types de TypeScript. */
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognizerType = new () => Recognizer;

function recognizerType(): RecognizerType | undefined {
  const { SpeechRecognition, webkitSpeechRecognition } = window as { SpeechRecognition?: RecognizerType; webkitSpeechRecognition?: RecognizerType };
  return SpeechRecognition ?? webkitSpeechRecognition;
}

/** Vrai dans Chrome, Edge, Samsung Internet et Safari. Opera ou Brave ont la fonction, mais aucun service ne répond. */
export function canListenOnline(): boolean {
  if (!recognizerType()) return false;
  const { userAgentData, vendor } = navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } };
  if (!userAgentData) return vendor.startsWith("Apple");
  return userAgentData.brands.some(({ brand }) => ["Google Chrome", "Microsoft Edge", "Samsung Internet"].includes(brand));
}

/**
 * Vrai si ce service est conseillé : ceux de Microsoft et de Google font en général moins d'erreurs que le modèle
 * de l'appareil dans les comparaisons publiées. Pour Safari, aucune mesure trouvée : pas de conseil.
 */
export const onlineIsBetter = () => canListenOnline() && "userAgentData" in navigator;

const PROBLEMS: Record<string, VoiceProblem> = { "not-allowed": "blocked", "audio-capture": "no-micro" };

/** Fin de l'écoute précédente : le navigateur n'en accepte qu'une à la fois. */
let previous = Promise.resolve();

/** Écoute et écrit avec le service du navigateur, qui envoie le son à son éditeur. */
export function listenOnline(lang: VoiceLang, events: VoiceEvents): VoiceSession {
  const Type = recognizerType()!;
  let recognizer: Recognizer | undefined;
  let close = () => {};
  let wanted = true;
  let ended = false;
  let problem: VoiceProblem | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  /** Question des prochains mots, et question où la phrase en cours a commencé. */
  let part = 0;
  let begun: number | undefined;
  let release = () => {};

  const end = () => {
    if (ended) return;
    ended = true;
    release();
    events.onEnd(problem);
  };
  const fail = (code: VoiceProblem) => {
    problem = code;
    wanted = false;
  };
  /** Ferme le micro même si le navigateur tarde ou oublie de prévenir : cela arrive sur iPhone. */
  const closeSoon = () => {
    const [late, shut] = [recognizer, close];
    setTimeout(() => {
      if (!late || recognizer !== late) return;
      late.abort();
      shut();
    }, 2000);
  };

  const run = () => {
    if (!wanted) return end();
    const current = new Type();
    const opened = Date.now();
    let heard = false;
    /** Le navigateur n'a pas pu joindre son service. */
    let lost = false;
    let written = 0;
    let pending = "";
    recognizer = current;
    current.lang = lang === "fr" ? "fr-FR" : "en-US";
    current.interimResults = true;
    // Sur Android, l'écoute continue répète les phrases : le navigateur en écoute une, puis on relance.
    current.continuous = !/android/i.test(navigator.userAgent);

    const write = (text: string) => {
      if (text.trim()) events.onWords(text.trim(), true, begun ?? part);
      begun = undefined;
    };
    // Certains navigateurs ne répondent jamais. Tant que l'élève n'a pas autorisé le micro, on attend.
    const watch = setInterval(async () => {
      const allowed = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => undefined);
      if (allowed?.state !== "granted" || recognizer !== current) return;
      clearInterval(watch);
      fail("service");
      current.abort();
      close();
    }, 6000);
    close = () => {
      clearInterval(watch);
      if (recognizer !== current) return;
      recognizer = undefined;
      current.onresult = current.onerror = current.onend = null;
      // Derniers mots entendus, que le navigateur n'a pas eu le temps de confirmer.
      write(pending);
      if (wanted) {
        failures = heard || (!lost && Date.now() - opened > 3000) ? 0 : failures + 1;
        if (failures > 4) fail("service");
      }
      // Le navigateur coupe l'écoute après un silence ou une phrase : on la relance, moins vite si cela échoue.
      if (wanted) retry = setTimeout(run, 100 * 2 ** failures);
      else end();
    };

    current.onstart = () => {
      clearInterval(watch);
      events.onOpen();
    };
    current.onresult = ({ results }) => {
      heard = true;
      while (written < results.length && results[written].isFinal) write(results[written++][0].transcript);
      pending = "";
      for (let index = written; index < results.length; index++) pending += results[index][0].transcript;
      if (pending.trim()) begun ??= part;
      events.onWords(pending.trim(), false, begun ?? part);
    };
    current.onerror = ({ error: code }) => {
      // Silence, coupure du réseau ou arrêt demandé : la fin de l'écoute suit, et elle est relancée s'il le faut.
      lost = code === "network";
      if (["no-speech", "aborted", "network"].includes(code)) return;
      fail(PROBLEMS[code] ?? "service");
      closeSoon();
    };
    current.onend = close;
    try {
      current.start();
    } catch {
      fail("service");
      close();
    }
  };

  const before = previous;
  previous = new Promise((resolve) => (release = resolve));
  before.then(run);

  return {
    cut: () => {
      part++;
    },
    stop: () => {
      if (!wanted) return;
      wanted = false;
      clearTimeout(retry);
      if (!recognizer) return end();
      recognizer.stop();
      closeSoon();
    },
    abort: () => {
      wanted = false;
      clearTimeout(retry);
      const open = recognizer;
      recognizer = undefined;
      open?.abort();
      end();
    },
  };
}
