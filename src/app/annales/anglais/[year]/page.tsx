import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OfficialSheet from "@/components/official/OfficialSheet";
import { getOfficialPapers } from "@/lib/content-loader";

export const dynamicParams = false;
export const generateStaticParams = () => getOfficialPapers().map(({ year }) => ({ year: String(year) }));

export async function generateMetadata({ params }: { params: Promise<{ year: string }> }): Promise<Metadata> {
  return { title: `Anglais, session ${(await params).year}` };
}

export default async function OfficialEnglishPage({ params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  const paper = getOfficialPapers().find((item) => String(item.year) === year);
  if (!paper) notFound();
  return <OfficialSheet paper={paper} />;
}
