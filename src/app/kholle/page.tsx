import React from "react";
import type { Metadata } from "next";
import KholleHome from "@/components/kholle/KholleHome";
import { getOralSummaries } from "@/lib/content-loader";

export const metadata: Metadata = { title: "Khôlles" };

export default function KhollePage() {
  return <KholleHome exercises={getOralSummaries()} />;
}
