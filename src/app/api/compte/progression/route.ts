import { randomUUID } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { NextResponse, type NextRequest } from "next/server";
import { fromThisSite, keyOf, readCookie, redis, syncTooFast, type Session } from "@/lib/comptes";
import { ERASED } from "@/lib/sync";

export const dynamic = "force-dynamic";

const MAX_SIZE = 3_000_000;
/** Taille une fois compressée : la base gratuite est partagée entre tous les comptes. */
const MAX_STORED = 1_500_000;

/**
 * Écrit seulement si la session est encore ouverte et si personne n'a écrit entre-temps : rien n'est écrasé.
 * Un effacement (données vides) ne compare pas les versions.
 */
const WRITE = `
local saved = redis.call('HMGET', KEYS[1], ARGV[1], 'version')
if not saved[1] then return 'closed' end
if ARGV[4] ~= '' and (saved[2] or '') ~= ARGV[2] then return 'other' end
redis.call('HSET', KEYS[1], 'version', ARGV[3], 'data', ARGV[4])
return 'done'`;

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
const denied = () => refuse(401, "Reconnecte-toi à ton compte.");

/** Exécute l'action pour le compte connecté, ou refuse. L'action vérifie elle-même que la session est encore ouverte. */
async function withSession(request: NextRequest, action: (session: Session) => Promise<NextResponse>) {
  const session = readCookie(request);
  // L'appareil annonce le compte qu'il affiche : si le cookie est celui d'un autre, rien n'est lu ni écrit.
  const expected = session && request.headers.get("x-compte") === encodeURIComponent(session.name);
  if (!session || !expected || !fromThisSite(request)) return denied();
  if (syncTooFast(session)) return refuse(429, "Trop de demandes. Réessaie plus tard.");
  try {
    return await action(session);
  } catch {
    return refuse(503, "Le service ne répond pas. Réessaie plus tard.");
  }
}

async function readProgress(name: string) {
  const [version, data] = await redis<(string | null)[]>("HMGET", keyOf(name), "version", "data");
  return {
    version: version ?? "",
    data: data ? gunzipSync(Buffer.from(data, "base64")).toString("utf8") : null,
  };
}

/** Progression en ligne ; 204 si l'appareil a déjà la dernière version. */
export function GET(request: NextRequest) {
  return withSession(request, async ({ name, field }) => {
    const [open, version] = await redis<(string | null)[]>("HMGET", keyOf(name), field, "version");
    if (!open) return denied();
    const known = request.nextUrl.searchParams.get("version") ?? "";
    return (version ?? "") === known ? new NextResponse(null, { status: 204 }) : NextResponse.json(await readProgress(name));
  });
}

/** Envoi de la progression ; 409 avec la version en ligne si un autre appareil a écrit entre-temps. */
export function PUT(request: NextRequest) {
  return withSession(request, async ({ name, field }) => {
    const text = await request.text();
    if (text.length > MAX_SIZE) return refuse(413, "Progression trop volumineuse.");
    let base: string;
    let data: string;
    try {
      ({ base, data } = JSON.parse(text));
      if (typeof base !== "string" || typeof data !== "string" || JSON.parse(data).app !== "prepa-ats") throw new Error();
    } catch {
      return refuse(400, "Progression illisible.");
    }
    const stored = gzipSync(data).toString("base64");
    if (stored.length > MAX_STORED) return refuse(413, "Progression trop volumineuse.");
    const version = randomUUID();
    const state = await redis<string>("EVAL", WRITE, 1, keyOf(name), field, base, version, stored);
    if (state === "closed") return denied();
    return state === "done" ? NextResponse.json({ version }) : NextResponse.json(await readProgress(name), { status: 409 });
  });
}

/** Efface la progression en ligne. Il reste une marque, pour que les autres appareils ne la renvoient pas. */
export function DELETE(request: NextRequest) {
  return withSession(request, async ({ name, field }) => {
    const state = await redis<string>("EVAL", WRITE, 1, keyOf(name), field, "", `${ERASED}${randomUUID()}`, "");
    return state === "done" ? NextResponse.json({ ok: true }) : denied();
  });
}
