import { NextResponse, type NextRequest } from "next/server";
import { accountsEnabled, checkPassword, emptyCookie, sessionCookie, tooManyTries } from "@/lib/comptes";

export const dynamic = "force-dynamic";

/** Connexion. */
export async function POST(request: NextRequest) {
  if (!accountsEnabled()) return NextResponse.json({ error: "Les comptes ne sont pas activés sur ce site." }, { status: 404 });
  try {
    if (await tooManyTries(request)) {
      return NextResponse.json({ error: "Trop d'essais. Réessaie dans un quart d'heure." }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ error: "Le service ne répond pas. Réessaie plus tard." }, { status: 503 });
  }
  const { identifiant, motDePasse } = await request.json().catch(() => ({}));
  const valid = typeof identifiant === "string" && typeof motDePasse === "string" && motDePasse.length <= 200;
  const name = valid ? checkPassword(identifiant.slice(0, 60), motDePasse.trim()) : null;
  if (!name) return NextResponse.json({ error: "Identifiant ou mot de passe incorrect." }, { status: 401 });
  const response = NextResponse.json({ name });
  response.cookies.set(sessionCookie(name));
  return response;
}

/** Déconnexion. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(emptyCookie());
  return response;
}
