import { NextResponse } from "next/server";
import { getQcmBank } from "@/lib/content-loader";

export const dynamic = "force-static";

/** Toutes les questions du site, pour le test chronométré et le carnet d'erreurs. */
export async function GET() {
  return NextResponse.json(getQcmBank());
}
