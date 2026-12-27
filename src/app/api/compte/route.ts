import { NextResponse, type NextRequest } from "next/server";
import {
  accountsEnabled,
  checkPassword,
  closeAllSessions,
  closeSession,
  emptyCookie,
  fromThisSite,
  logInTooFast,
  logOutTooFast,
  networkOf,
  openSession,
  readCookie,
  tooManyTries,
} from "@/lib/comptes";

export const dynamic = "force-dynamic";

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
const foreign = () => refuse(403, "Requête refusée.");
const broken = () => refuse(503, "Le service ne répond pas. Réessaie plus tard.");
const wrong = () => refuse(401, "Identifiant ou mot de passe incorrect.");
const later = () => refuse(429, "Trop de demandes. Réessaie plus tard.");

/** Connexion. */
export async function POST(request: NextRequest) {
  if (!accountsEnabled()) return refuse(404, "Les comptes ne sont pas activés sur ce site.");
  if (!fromThisSite(request)) return foreign();
  const body = await request.json().catch(() => null);
  const { identifiant, motDePasse } = body ?? {};
  if (typeof identifiant !== "string" || typeof motDePasse !== "string") return wrong();
  if (identifiant.length > 60 || motDePasse.length > 200) return wrong();
  const network = networkOf(request);
  try {
    if (await tooManyTries(network, identifiant)) return refuse(429, "Trop d'essais. Réessaie dans un quart d'heure.");
    const name = await checkPassword(identifiant, motDePasse.trim());
    if (!name) return wrong();
    if (logInTooFast(name)) return later();
    const response = NextResponse.json({ name });
    response.cookies.set(await openSession(name, network));
    return response;
  } catch {
    return broken();
  }
}

/** Déconnexion de cet appareil, ou de tous les appareils du compte avec « ?partout=1 ». */
export async function DELETE(request: NextRequest) {
  if (!fromThisSite(request)) return foreign();
  const everywhere = request.nextUrl.searchParams.get("partout") === "1";
  const session = readCookie(request);
  try {
    if (session && logOutTooFast(session)) return later();
    if (everywhere) {
      if (!session || !(await closeAllSessions(session))) return refuse(401, "Reconnecte-toi à ton compte.");
    } else if (session) {
      await closeSession(session);
    }
  } catch {
    // Base en panne : cet appareil est déconnecté quand même, mais on ne peut pas promettre de fermer les autres.
    if (everywhere) return broken();
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(emptyCookie());
  return response;
}
