import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { isIPv6 } from "node:net";
import type { NextRequest } from "next/server";

/**
 * Comptes du site (côté serveur seulement).
 *
 * ATS_COMPTES contient « prénom:sel:empreinte », un compte après l'autre, séparés par « ; ».
 * Le mot de passe n'est écrit nulle part. La valeur se fabrique avec `npm run comptes prénom`.
 * Sans cette variable ou sans base Redis, le site reste en mode invité pour tout le monde.
 */
const COOKIE = "ats_compte";
const SESSION_SECONDS = 180 * 24 * 60 * 60;

interface Account {
  name: string;
  salt: string;
  hash: string;
}

function readAccounts(): Account[] {
  return (process.env.ATS_COMPTES ?? "")
    .split(";")
    .map((line) => line.trim().split(":"))
    .filter((parts) => parts.length === 3 && parts.every(Boolean))
    .map(([name, salt, hash]) => ({ name: cleanName(name), salt, hash }));
}

/** « Alice », « alice » et « ALICE  » désignent le même compte. */
export const cleanName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** Vercel nomme ces variables selon l'intégration : on accepte les deux noms, avec ou sans préfixe. */
function redisAccess(): { url: string; token: string } | null {
  const find = (...ends: string[]) =>
    Object.entries(process.env).find(([key, value]) => value && ends.some((end) => key.endsWith(end)))?.[1];
  const url = find("KV_REST_API_URL", "UPSTASH_REDIS_REST_URL");
  const token = find("KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN");
  return url && token ? { url, token } : null;
}

export const accountsEnabled = () => readAccounts().length > 0 && redisAccess() !== null;

/** Une commande Redis, par l'interface HTTP d'Upstash. */
export async function redis<T>(...command: (string | number)[]): Promise<T> {
  const access = redisAccess();
  if (!access) throw new Error("Base Redis absente");
  const response = await fetch(access.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${access.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const body = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || body.error) throw new Error(body.error ?? `Redis ${response.status}`);
  return body.result as T;
}

// ---------------------------------------------------------------- Mot de passe

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

const hashOf = (password: string, salt: string) =>
  new Promise<string>((resolve, reject) =>
    scrypt(password, salt, 32, (error, key) => (error ? reject(error) : resolve(key.toString("base64url"))))
  );

/** Nom du compte si le mot de passe est bon. Un nom inconnu demande le même temps de calcul. */
export async function checkPassword(name: string, password: string): Promise<string | null> {
  const account = readAccounts().find((item) => item.name === cleanName(name));
  const hash = await hashOf(password, account?.salt ?? "aucun-compte");
  return account && same(hash, account.hash) ? account.name : null;
}

// ---------------------------------------------------------------- Sessions

export interface Session {
  name: string;
  /** Nom de cette session dans la base : « session:date de fin:numéro ». */
  field: string;
}

/**
 * Tout ce qui concerne un compte tient sous une seule clé : version et données de la progression, sessions ouvertes.
 * Vérifier la session et lire la version coûte ainsi une seule commande. L'offre gratuite en donne 500 000 par mois,
 * et un script (EVAL) en compte une, plus une par `redis.call`.
 */
export const keyOf = (name: string) => `ats:progression:${name}`;

const MAX_SESSIONS = 20;
/** Un an après la dernière connexion, le compte est vidé. Chaque appareil garde sa copie. */
const KEEP_SECONDS = 365 * 24 * 60 * 60;

/** Ouvre une session et oublie les essais ratés. Retire les sessions finies et, au-delà de 20, les plus anciennes. */
const OPEN = `
redis.call('DEL', KEYS[2])
local open = {}
for _, field in ipairs(redis.call('HKEYS', KEYS[1])) do
  if field:sub(1, 8) == 'session:' then table.insert(open, field) end
end
table.sort(open)
for i, field in ipairs(open) do
  if field < ARGV[2] or i <= #open - tonumber(ARGV[3]) then redis.call('HDEL', KEYS[1], field) end
end
redis.call('HSET', KEYS[1], ARGV[1], 1)
redis.call('EXPIRE', KEYS[1], ARGV[4])
return 1`;

/** Ferme toutes les sessions, sauf si celle qui le demande est déjà fermée : une copie du cookie ne suffit pas. */
const CLOSE_ALL = `
if redis.call('HEXISTS', KEYS[1], ARGV[1]) == 0 then return 0 end
for _, field in ipairs(redis.call('HKEYS', KEYS[1])) do
  if field:sub(1, 8) == 'session:' then redis.call('HDEL', KEYS[1], field) end
end
return 1`;

/** L'empreinte du compte signe le cookie : changer le mot de passe déconnecte tous les appareils. */
const sign = (account: Account, text: string) => createHmac("sha256", account.hash).update(text).digest("base64url");

/** Ouvre une session et donne son cookie. */
export async function openSession(name: string, network: string) {
  const account = readAccounts().find((item) => item.name === name)!;
  const id = randomBytes(16).toString("base64url");
  const now = Date.now();
  const end = now + SESSION_SECONDS * 1000;
  const keys = [keyOf(name), triesKey(network, name)];
  await redis("EVAL", OPEN, 2, ...keys, `session:${end}:${id}`, `session:${now}`, MAX_SESSIONS - 1, KEEP_SECONDS);
  const text = `${name}.${id}.${end}`;
  return {
    name: COOKIE,
    value: `${text}.${sign(account, text)}`,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/compte",
    maxAge: SESSION_SECONDS,
  };
}

export const emptyCookie = () => ({ name: COOKIE, value: "", path: "/api/compte", maxAge: 0 });

/** Session écrite dans le cookie, si la signature est bonne. Un faux cookie est refusé sans interroger la base. */
export function readCookie(request: NextRequest): Session | null {
  const [name, id, end, signature] = (request.cookies.get(COOKIE)?.value ?? "").split(".");
  const account = readAccounts().find((item) => item.name === name);
  if (!account || !signature || !same(signature, sign(account, `${name}.${id}.${end}`))) return null;
  return Number(end) > Date.now() ? { name, field: `session:${end}:${id}` } : null;
}

export const closeSession = ({ name, field }: Session) => redis("HDEL", keyOf(name), field);

/** Faux si la session qui le demande est déjà fermée. */
export const closeAllSessions = async ({ name, field }: Session) =>
  (await redis<number>("EVAL", CLOSE_ALL, 1, keyOf(name), field)) === 1;

// ---------------------------------------------------------------- Abus

/**
 * Vrai si la requête part d'une page de ce site. Sans ce contrôle, un lien piégé peut connecter un élève
 * au compte de quelqu'un d'autre, et sa progression part alors chez cette personne.
 */
export function fromThisSite(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin") ?? "";
  return URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/** Réseau du visiteur. En IPv6, une personne dispose de milliards d'adresses : on garde seulement le début (/48). */
export function networkOf(request: NextRequest): string {
  // Vercel écrit lui-même cet en-tête : un visiteur ne peut pas le falsifier.
  const header = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  const address = header.trim().replace(/^::ffff:(?=\d+\.)/i, "");
  if (!isIPv6(address)) return address;
  const [left, right] = address.split("::").map((part) => part.split(":").filter(Boolean));
  const groups = right ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return groups.slice(0, 3).map((group) => parseInt(group, 16).toString(16)).join(":");
}

/** Première barrière, en mémoire : une rafale est arrêtée avant de coûter un calcul ou une commande. */
const recent = new Map<string, { count: number; until: number }>();
function tooFast(who: string, max: number, seconds: number): boolean {
  const now = Date.now();
  let entry = recent.get(who);
  if (!entry || entry.until < now) {
    if (recent.size > 5000) recent.clear();
    entry = { count: 0, until: now + seconds * 1000 };
    recent.set(who, entry);
  }
  return ++entry.count > max;
}

const DAY = 24 * 60 * 60;
const QUARTER = 15 * 60;

/** Limites larges pour un élève, mais un seul compte ne peut pas vider en une nuit le quota partagé par tous. */
export const syncTooFast = ({ name }: Session) =>
  tooFast(`minute ${name}`, 60, 60) || tooFast(`jour ${name}`, 2000, DAY);
export const logInTooFast = (name: string) => tooFast(`connexion ${name}`, 30, DAY);
/** Limite à part, par session : inonder un compte n'empêche pas son propriétaire de déconnecter les autres appareils. */
export const logOutTooFast = ({ field }: Session) => tooFast(`sortie ${field}`, 5, DAY);

/** Le numéro du quart d'heure fait partie de la clé. L'adresse et le nom ne sont pas gardés en clair. */
const triesKey = (network: string, name: string) => {
  const text = `${Math.floor(Date.now() / 1000 / QUARTER)} ${network} ${cleanName(name)}`;
  return `ats:essais:${createHmac("sha256", process.env.ATS_COMPTES ?? "").update(text).digest("base64url").slice(0, 16)}`;
};
/** Blocages en cours, en mémoire : les essais suivants n'usent pas le quota de la base. */
const blocked = new Set<string>();

/**
 * Par quart d'heure : 50 essais pour tout un réseau, et 10 essais ratés pour un compte depuis ce réseau.
 * Un lycée entier partage souvent la même adresse : se tromper exprès ne doit pas bloquer tout de suite les autres.
 */
export async function tooManyTries(network: string, name: string): Promise<boolean> {
  const key = triesKey(network, name);
  if (tooFast(`réseau ${network}`, 50, QUARTER) || blocked.has(key)) return true;
  const tries = await redis<number>("INCR", key);
  if (tries === 1) await redis("EXPIRE", key, QUARTER);
  if (tries <= 10) return false;
  if (blocked.size > 5000) blocked.clear();
  blocked.add(key);
  return true;
}
