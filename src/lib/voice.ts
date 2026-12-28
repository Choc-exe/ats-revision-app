/** Deux façons d'écrire la voix, avec les mêmes échanges : sur l'appareil (voice-local.ts) ou par le service du navigateur (voice-online.ts). */

export type VoiceLang = "fr" | "en";

/** Où la voix devient du texte. */
export type VoicePlace = "local" | "online";

export type VoiceProblem = "blocked" | "no-micro" | "busy" | "download" | "engine" | "service";

export interface VoiceEvents {
  /** Le micro est ouvert. */
  onOpen: () => void;
  /** Mots entendus, définitifs ou non. « part » compte les changements de question depuis le début de l'écoute. */
  onWords: (text: string, final: boolean, part: number) => void;
  /** Fin de l'écoute, demandée ou non. */
  onEnd: (problem?: VoiceProblem) => void;
}

export interface VoiceSession {
  /** Ce qui sera dit à partir de maintenant va avec une autre question. */
  cut: () => void;
  /** Ferme le micro. Les derniers mots arrivent, puis « onEnd ». */
  stop: () => void;
  /** Ferme tout de suite, sans attendre les derniers mots. */
  abort: () => void;
}

const PROBLEMS: Record<VoiceProblem, string> = {
  blocked: "Le micro est bloqué. Autorise-le avec l'icône à gauche de l'adresse du site, puis réessaie.",
  "no-micro": "Aucun micro trouvé. Branche ou active un micro, puis réessaie.",
  busy: "Ton micro est déjà pris par un autre logiciel. Ferme-le, puis réessaie.",
  download: "Le téléchargement n'a pas marché. Vérifie ta connexion, puis réessaie.",
  engine: "Ton appareil n'arrive pas à écrire ta voix. Ferme d'autres onglets et réessaie, ou écris ta réponse.",
  service: "Le service de ton navigateur ne répond pas. Vérifie ta connexion, ou choisis « Sur mon appareil ».",
};
export const explain = (problem: VoiceProblem) => PROBLEMS[problem];
