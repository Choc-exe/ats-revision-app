import { randomUUID } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { NextResponse, type NextRequest } from "next/server";
import { readSession, redis } from "@/lib/comptes";
import { ERASED } from "@/lib/sync";

export const dynamic = "force-dynamic";

const MAX_SIZE = 3_000_000;
const keyOf = (name: string) => `ats:progression:${name}`;

/** Enregistre seulement si personne n'a écrit entre-temps ; sinon rien n'est écrasé. */
const SAVE = `
local current = redis.call('HGET', KEYS[1], 'version') or ''
if current ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'version', ARGV[2], 'data', ARGV[3])
return 1`;

async function readProgress(name: string) {
  const [version, data] = await redis<(string | null)[]>("HMGET", keyOf(name), "version", "data");
  return {
    version: version ?? "",
    data: data ? gunzipSync(Buffer.from(data, "base64")).toString("utf8") : null,
  };
}

const denied = () => NextResponse.json({ error: "Reconnecte-toi à ton compte." }, { status: 401 });
const broken = () => NextResponse.json({ error: "Le service ne répond pas. Réessaie plus tard." }, { status: 503 });

/** Progression en ligne ; 204 si l'appareil a déjà la dernière version. */
export async function GET(request: NextRequest) {
  const name = readSession(request);
  if (!name) return denied();
  try {
    const saved = await readProgress(name);
    if (saved.version === (request.nextUrl.searchParams.get("version") ?? "")) return new NextResponse(null, { status: 204 });
    return NextResponse.json(saved, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return broken();
  }
}

/** Envoi de la progression ; 409 avec la version en ligne si un autre appareil a écrit entre-temps. */
export async function PUT(request: NextRequest) {
  const name = readSession(request);
  if (!name) return denied();
  const text = await request.text();
  if (text.length > MAX_SIZE) return NextResponse.json({ error: "Progression trop volumineuse." }, { status: 413 });
  let base: string;
  let data: string;
  try {
    ({ base, data } = JSON.parse(text));
    if (typeof base !== "string" || JSON.parse(data).app !== "prepa-ats") throw new Error();
  } catch {
    return NextResponse.json({ error: "Progression illisible." }, { status: 400 });
  }
  try {
    const version = randomUUID();
    const saved = await redis<number>("EVAL", SAVE, 1, keyOf(name), base, version, gzipSync(data).toString("base64"));
    if (saved === 1) return NextResponse.json({ version });
    return NextResponse.json(await readProgress(name), { status: 409 });
  } catch {
    return broken();
  }
}

/** Efface la progression en ligne. Il ne reste qu'une marque, pour que les autres appareils ne la renvoient pas. */
export async function DELETE(request: NextRequest) {
  const name = readSession(request);
  if (!name) return denied();
  try {
    await redis("DEL", keyOf(name));
    await redis("HSET", keyOf(name), "version", `${ERASED}${randomUUID()}`);
    return NextResponse.json({ ok: true });
  } catch {
    return broken();
  }
}
