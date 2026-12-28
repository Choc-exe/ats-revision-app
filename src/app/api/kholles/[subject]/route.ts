import { NextResponse } from "next/server";
import { getOralExercises } from "@/lib/content-loader";
import { ORALS } from "@/lib/kholles";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => ORALS.map((oral) => ({ subject: oral.id as string }));

/** Exercices de khôlle d'une matière, avec leurs corrigés. */
export async function GET(_request: Request, { params }: { params: Promise<{ subject: string }> }) {
  return NextResponse.json(getOralExercises((await params).subject));
}
