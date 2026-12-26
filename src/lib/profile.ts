/**
 * Profil de l'élève : la session qu'il prépare et son diplôme.
 * Il reste dans le navigateur, comme la progression.
 */
export type BackgroundId = "numerique" | "electrique" | "mecanique" | "autre";

export interface Background {
  id: BackgroundId;
  label: string;
  examples: string;
  /** Chapitres par lesquels commencer, car ce diplôme les aborde peu. */
  first: string[];
  /** Chapitres proches du diplôme : proposés plus tard, à vérifier par le QCM. */
  familiar: string[];
}

/** Repères indicatifs : le niveau réel vient des résultats de l'élève. */
export const BACKGROUNDS: Background[] = [
  {
    id: "numerique",
    label: "Informatique, électronique, réseaux",
    examples: "BTS CIEL (ex-SN), BUT informatique ou R&T",
    first: ["mathematiques/00-raisonnement-calculs-base", "physique-chimie/01-mouvement-et-interactions", "sii/02-cinematique-solide"],
    familiar: ["informatique/01-bases-tableaux", "sii/06-logique-etats-chronogrammes", "sii/07-acquerir-communiquer"],
  },
  {
    id: "electrique",
    label: "Électricité, automatismes",
    examples: "BTS Électrotechnique ou CRSA, BUT GEII",
    first: ["mathematiques/00-raisonnement-calculs-base", "physique-chimie/01-mouvement-et-interactions", "sii/02-cinematique-solide"],
    familiar: ["physique-chimie/03-electrocinetique-regimes-sinusoidaux", "sii/06-logique-etats-chronogrammes", "sii/04-convertisseurs-machines"],
  },
  {
    id: "mecanique",
    label: "Mécanique, conception, production",
    examples: "BTS CPI ou CPRP, BUT GMP",
    first: ["mathematiques/00-raisonnement-calculs-base", "physique-chimie/03-electrocinetique-regimes-sinusoidaux", "informatique/01-bases-tableaux"],
    familiar: ["sii/02-cinematique-solide", "sii/05-ingenierie-systeme-conception-exp", "sii/03-statique-dynamique-pfd"],
  },
  {
    id: "autre",
    label: "Autre",
    examples: "Maintenance, énergie, bâtiment, licence…",
    first: ["mathematiques/00-raisonnement-calculs-base"],
    familiar: [],
  },
];

export interface Profile {
  session?: number;
  background?: BackgroundId;
}

const PROFILE_KEY = "ats-profile-v1";
const CHANGED = "ats-profile-changed";

/** Ne garde que des valeurs connues : le stockage ou une sauvegarde peuvent être abîmés. */
export function cleanProfile(value: unknown): Profile {
  const { session, background } = (value && typeof value === "object" ? value : {}) as Profile;
  return {
    session: typeof session === "number" ? session : undefined,
    background: BACKGROUNDS.some((item) => item.id === background) ? background : undefined,
  };
}

export function getProfile(): Profile {
  if (typeof window === "undefined") return {};
  try {
    return cleanProfile(JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}"));
  } catch {
    return {};
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Stockage bloqué : le choix ne vaut que pour cette visite.
  }
  window.dispatchEvent(new CustomEvent<Profile>(CHANGED, { detail: profile }));
}

export function clearProfile() {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Stockage bloqué : rien n'était enregistré.
  }
  window.dispatchEvent(new CustomEvent<Profile>(CHANGED, { detail: {} }));
}

export function onProfileChange(listener: (profile: Profile) => void): () => void {
  const handle = (event: Event) => listener((event as CustomEvent<Profile>).detail);
  window.addEventListener(CHANGED, handle);
  return () => window.removeEventListener(CHANGED, handle);
}

export const getBackground = (profile: Profile) => BACKGROUNDS.find((item) => item.id === profile.background);
