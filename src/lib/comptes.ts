import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Comptes du site (côté serveur seulement).
 *
 * ATS_COMPTES contient « prénom:sel:empreinte », un compte après l'autre, séparés par « ; ».
 * Le mot de passe n'est écrit nulle part. La valeur se fabrique avec `npm run comptes prénom`.
 * Sans cette variable ou sans base Redis, le site reste en mode invité pour tout le monde.
 */
const COOKIE = "ats_compte";
const DAYS = 365;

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

/** « Benjamin », « benjamin » et « BENJAMIN  » désignent le même compte. */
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
  });
  const body = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || body.error) throw new Error(body.error ?? `Redis ${response.status}`);
  return body.result as T;
}

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Nom du compte si le mot de passe est bon. Un nom inconnu demande le même temps de calcul. */
export function checkPassword(name: string, password: string): string | null {
  const account = readAccounts().find((item) => item.name === cleanName(name));
  const hash = scryptSync(password, account?.salt ?? "aucun-compte", 32).toString("base64url");
  return account && same(hash, account.hash) ? account.name : null;
}

/** L'empreinte du compte signe le cookie : changer le mot de passe déconnecte tous les appareils. */
const sign = (account: Account, text: string) => createHmac("sha256", account.hash).update(text).digest("base64url");

export function sessionCookie(name: string) {
  const account = readAccounts().find((item) => item.name === name)!;
  const text = `${account.name}.${Date.now() + DAYS * 24 * 60 * 60 * 1000}`;
  return {
    name: COOKIE,
    value: `${text}.${sign(account, text)}`,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/compte",
    maxAge: DAYS * 24 * 60 * 60,
  };
}

export const emptyCookie = () => ({ name: COOKIE, value: "", path: "/api/compte", maxAge: 0 });

export function readSession(request: NextRequest): string | null {
  const [name, end, signature] = (request.cookies.get(COOKIE)?.value ?? "").split(".");
  const account = readAccounts().find((item) => item.name === name);
  if (!account || !signature || !same(signature, sign(account, `${name}.${end}`))) return null;
  return Number(end) > Date.now() ? account.name : null;
}

/** Dix essais par quart d'heure et par connexion internet. */
export async function tooManyTries(request: NextRequest): Promise<boolean> {
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  // L'adresse n'est pas gardée en clair, et la clé disparaît au bout d'un quart d'heure.
  const id = createHmac("sha256", process.env.ATS_COMPTES ?? "").update(address).digest("base64url").slice(0, 16);
  const tries = await redis<number>(
    "EVAL",
    "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], 900) end return n",
    1,
    `ats:essais:${id}`
  );
  return tries > 10;
}
