import { NextResponse } from "next/server";
import { getEnglishExamBank } from "@/lib/content-loader";

export const dynamic = "force-static";

/** Questions du test d'anglais au format du concours. */
export async function GET() {
  return NextResponse.json(getEnglishExamBank());
}
