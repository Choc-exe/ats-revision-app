import { onProfileChange } from "@/lib/profile";
import { clearProgress, exportProgress, hasProgress, importProgress, PROGRESS_CHANGED } from "@/lib/srs-storage";

/**
 * Synchronisation de la progression avec le compte (côté navigateur).
 * Le navigateur garde toujours sa copie : le site marche sans connexion et envoie le reste plus tard.
 */
const ACCOUNT_KEY = "ats-compte-v1";
/** Progression faite en invité, mise de côté pendant qu'un compte est ouvert sur cet appareil. */
const GUEST_KEY = "ats-invite-v1";
const CHANGED = "ats-compte-changed";
const DELAY = 4000;
/** Début du numéro de version laissé en ligne quand la progression y a été effacée. */
export const ERASED = "efface-";

export interface Account {
  name: string;
  /** Version en ligne déjà fusionnée dans cet appareil. */
  version: string;
  /** Date du dernier changement pas encore envoyé, ou 0. */
  pending: number;
  syncedAt: number;
  error?: string;
}

export function getAccount(): Account | null {
  try {
    const value = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? "null");
    return typeof value?.name === "string" ? value : null;
  } catch {
    return null;
  }
}

function setAccount(account: Account | null) {
  try {
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    // Stockage bloqué : le compte ne peut pas être retenu.
  }
  window.dispatchEvent(new Event(CHANGED));
}
const update = (change: Partial<Account>) => {
  const account = getAccount();
  if (account) setAccount({ ...account, ...change });
};

export function onAccountChange(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

// ---------------------------------------------------------------- Échanges

const API = "/api/compte/progression";
let applying = false;

class SyncError extends Error {}

function apply(data: string | null) {
  if (!data) return;
  applying = true;
  try {
    importProgress(data);
  } finally {
    applying = false;
  }
}

async function errorOf(response: Response): Promise<SyncError> {
  const body = await response.json().catch(() => ({}));
  return new SyncError(body.error ?? "La synchronisation a échoué.");
}

async function exchange() {
  const account = getAccount();
  if (!account) return;

  // 1. Recevoir ce que les autres appareils ont envoyé.
  const received = await fetch(`${API}?version=${encodeURIComponent(account.version)}`, { cache: "no-store" });
  if (received.status !== 204) {
    if (!received.ok) throw await errorOf(received);
    const online = await received.json();
    if (account.version && online.version.startsWith(ERASED)) {
      // Effacée depuis un autre appareil : on ne la renvoie pas, celui-ci repasse en invité avec sa copie.
      await fetch("/api/compte", { method: "DELETE" });
      setAccount(null);
      return;
    }
    apply(online.data);
    // Base vidée ou neuve : cet appareil renvoie sa copie.
    update({ version: online.version, ...(online.data ? {} : { pending: Date.now() }) });
  }

  // 2. Envoyer ce qui a changé ici. Si un autre appareil écrit en même temps, on fusionne et on recommence.
  for (let tries = 0; tries < 4; tries++) {
    const { version, pending } = getAccount() ?? { version: "", pending: 0 };
    if (!pending) break;
    const sent = await fetch(API, { method: "PUT", body: JSON.stringify({ base: version, data: exportProgress() }) });
    if (sent.status === 409) {
      const online = await sent.json();
      apply(online.data);
      update({ version: online.version });
      continue;
    }
    if (!sent.ok) throw await errorOf(sent);
    // Un changement fait pendant l'envoi reste à envoyer.
    update({ version: (await sent.json()).version, pending: getAccount()?.pending === pending ? 0 : getAccount()?.pending });
  }
  update({ syncedAt: Date.now(), error: undefined });
}

let running: Promise<boolean> | null = null;

/** Lance un échange (un seul à la fois, même avec plusieurs onglets). Vrai si tout est à jour. */
export function syncNow(): Promise<boolean> {
  running ??= (async () => {
    try {
      if (navigator.locks) await navigator.locks.request("ats-sync", exchange);
      else await exchange();
      return !getAccount()?.pending;
    } catch (error) {
      update({ error: error instanceof SyncError ? error.message : "Pas de connexion : l'envoi se fera plus tard." });
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** À appeler une fois par page chargée : écoute les changements et synchronise au bon moment. */
export function startSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(syncNow, DELAY);
  };
  const changed = () => {
    if (applying || !getAccount()) return;
    update({ pending: Date.now() });
    later();
  };
  const visible = () => {
    const account = getAccount();
    if (!account) return;
    // En quittant la page, on envoie tout de suite ; en revenant, on reçoit.
    if (document.visibilityState === "hidden" ? account.pending : Date.now() - account.syncedAt > 20_000) syncNow();
  };
  const online = () => getAccount() && syncNow();

  if (getAccount()) syncNow();
  window.addEventListener(PROGRESS_CHANGED, changed);
  window.addEventListener("online", online);
  document.addEventListener("visibilitychange", visible);
  const stopProfile = onProfileChange(changed);
  return () => {
    clearTimeout(timer);
    window.removeEventListener(PROGRESS_CHANGED, changed);
    window.removeEventListener("online", online);
    document.removeEventListener("visibilitychange", visible);
    stopProfile();
  };
}

// ---------------------------------------------------------------- Connexion

/**
 * Ouvre un compte sur cet appareil. `keepGuest` ajoute au compte la progression faite ici en invité ;
 * sinon elle est mise de côté et revient à la déconnexion.
 */
export async function logIn(identifiant: string, motDePasse: string, keepGuest: boolean): Promise<void> {
  const response = await fetch("/api/compte", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifiant, motDePasse }),
  }).catch(() => {
    throw new Error("Pas de connexion internet.");
  });
  if (!response.ok) throw await errorOf(response);
  const { name } = await response.json();

  const previous = getAccount();
  if (previous && previous.name !== name) {
    if (previous.pending) {
      await fetch("/api/compte", { method: "DELETE" });
      throw new Error(
        `Cet appareil garde du travail de ${previous.name} qui n'a pas été envoyé. Reconnecte d'abord ${previous.name}, puis déconnecte-le.`
      );
    }
    clearProgress();
  } else if (!previous && !keepGuest && hasProgress()) {
    localStorage.setItem(GUEST_KEY, exportProgress());
    clearProgress();
  }
  setAccount({ name, version: previous?.name === name ? previous.version : "", pending: Date.now(), syncedAt: 0 });
  await syncNow();
}

/** Ferme le compte sur cet appareil, seulement si tout a été envoyé. L'appareil repasse en invité. */
export async function logOut(): Promise<void> {
  if (getAccount()?.pending && !(await syncNow())) {
    throw new Error(`Une partie de ta progression n'est pas encore envoyée. ${getAccount()?.error ?? "Réessaie."}`);
  }
  await fetch("/api/compte", { method: "DELETE" }).catch(() => {
    throw new Error("Pas de connexion internet.");
  });
  setAccount(null);
  clearProgress();
  const guest = localStorage.getItem(GUEST_KEY);
  if (guest) {
    apply(guest);
    localStorage.removeItem(GUEST_KEY);
  }
}

/** Efface la progression en ligne, puis ferme le compte en gardant la copie de cet appareil. */
export async function deleteOnline(): Promise<void> {
  const response = await fetch(API, { method: "DELETE" }).catch(() => {
    throw new Error("Pas de connexion internet.");
  });
  if (!response.ok) throw await errorOf(response);
  await fetch("/api/compte", { method: "DELETE" }).catch(() => {});
  setAccount(null);
}
