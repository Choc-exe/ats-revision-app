import type { VoiceEvents, VoiceLang, VoiceProblem, VoiceSession } from "@/lib/voice";

/** Même nom que dans public/voix-worker.js, qui range ici les quatre fichiers d'une langue. */
const CACHE = "voix-kroko-2025-08-";
const FILES = 4;
/** À télécharger une fois par langue : modèle et moteur de calcul. */
export const LOCAL_SIZE = "75 Mo";

/** Vrai si le navigateur peut écrire la voix lui-même : tous les navigateurs récents, en https ou sur localhost. */
export const canListenLocally = () =>
  window.isSecureContext && Boolean(navigator.mediaDevices) && ["AudioWorkletNode", "WebAssembly", "Worker", "caches"].every((name) => name in window);

export async function isDownloaded(lang: VoiceLang): Promise<boolean> {
  try {
    return (await caches.has(CACHE + lang)) && (await (await caches.open(CACHE + lang)).keys()).length === FILES;
  } catch {
    return false;
  }
}

interface Engine {
  lang: VoiceLang;
  worker: Worker;
  ready: Promise<void>;
  /** Rejette « ready » si le moteur est fermé avant d'être prêt. */
  cancel: () => void;
  onProgress?: (part: number) => void;
}
/** Un seul moteur à la fois : il occupe environ 250 Mo de mémoire. */
let engine: Engine | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;

function close() {
  engine?.worker.terminate();
  engine?.cancel();
  engine = undefined;
}

function engineFor(lang: VoiceLang): Engine {
  clearTimeout(idle);
  if (engine?.lang === lang) return engine;
  close();
  const worker = new Worker("/voix-worker.js", { type: "module" });
  let cancel = () => {};
  const next: Engine = {
    lang,
    worker,
    cancel: () => cancel(),
    ready: new Promise((resolve, reject) => {
      cancel = () => reject(new Error("fermé"));
      worker.addEventListener("message", ({ data }) => {
        if (data.type === "progress") next.onProgress?.(data.value);
        if (data.type === "ready") resolve();
        if (data.type === "error" && data.stage === "load") reject(new Error(data.message));
      });
      // Le moteur de calcul n'a pas pu être chargé.
      worker.addEventListener("error", () => reject(new Error("moteur")));
    }),
  };
  engine = next;
  next.ready.catch(() => {
    // Le prochain essai repart de zéro.
    if (engine === next) close();
  });
  worker.postMessage({ type: "load", lang });
  return next;
}

/** Télécharge le modèle s'il le faut et le prépare. `onProgress` reçoit une part entre 0 et 1. */
export function prepareVoice(lang: VoiceLang, onProgress?: (part: number) => void): Promise<void> {
  const next = engineFor(lang);
  next.onProgress = onProgress;
  return next.ready;
}

/** Arrête un téléchargement en cours. */
export const cancelVoice = close;

/** Rend la mémoire une minute après la fin de l'oral : un autre tirage suit souvent. */
export function releaseVoice() {
  clearTimeout(idle);
  idle = setTimeout(close, 60_000);
}

const problemOf = (error: unknown): VoiceProblem => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return name === "NotFoundError" || name === "OverconstrainedError" ? "no-micro" : "engine";
};

interface Micro {
  rate: number;
  close: () => void;
}

async function openMicro(onSound: (samples: Float32Array) => void, onLost: () => void): Promise<Micro> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext();
  const shut = () => {
    stream.getTracks().forEach((track) => track.stop());
    if (context.state !== "closed") context.close();
  };
  try {
    await context.audioWorklet.addModule("/voix-micro.js");
    await context.resume();
    const node = new AudioWorkletNode(context, "micro", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
    node.port.onmessage = ({ data }) => onSound(data);
    context.createMediaStreamSource(stream).connect(node);
    stream.getAudioTracks()[0].addEventListener("ended", onLost);
    return { rate: context.sampleRate, close: shut };
  } catch (error) {
    shut();
    throw error;
  }
}

/** Demande l'autorisation du micro, puis le referme. */
export async function askMicro(): Promise<VoiceProblem | undefined> {
  try {
    (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((track) => track.stop());
    return undefined;
  } catch (error) {
    return problemOf(error);
  }
}

let count = 0;

/** Écoute et écrit sur l'appareil. Le micro s'ouvre tout de suite : ce qui est dit pendant le chargement du modèle est écrit ensuite. */
export function listenLocally(lang: VoiceLang, events: VoiceEvents): VoiceSession {
  const id = ++count;
  const { worker, ready } = engineFor(lang);
  let micro: Micro | undefined;
  let state: "open" | "stopping" | "ended" = "open";

  const end = (problem?: VoiceProblem) => {
    if (state === "ended") return;
    state = "ended";
    micro?.close();
    worker.removeEventListener("message", hear);
    events.onEnd(problem);
  };
  const hear = ({ data }: MessageEvent) => {
    if (data.id !== id) return;
    if (data.type === "end") end();
    else if (data.type === "error") end("engine");
    else events.onWords(data.text, data.type === "final", data.part);
  };
  const stop = () => {
    if (state !== "open") return;
    state = "stopping";
    micro?.close();
    worker.postMessage({ type: "stop", id });
  };

  worker.addEventListener("message", hear);
  ready.catch(() => end("download"));
  openMicro(
    (samples) => state === "open" && worker.postMessage({ type: "audio", samples }, [samples.buffer]),
    // Micro débranché : on garde ce qui a été dit.
    stop
  ).then(
    (opened) => {
      micro = opened;
      if (state !== "open") return opened.close();
      worker.postMessage({ type: "start", id, rate: opened.rate });
      return events.onOpen();
    },
    (error) => end(problemOf(error))
  );

  return {
    cut: () => worker.postMessage({ type: "cut" }),
    stop,
    abort: () => {
      worker.postMessage({ type: "abort" });
      end();
    },
  };
}
