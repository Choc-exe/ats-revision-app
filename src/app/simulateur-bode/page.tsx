import React from "react";
import BodeStepSimulator from "@/components/interactive/BodeStepSimulator";
import { Activity } from "lucide-react";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Traceur de Diagrammes de Bode & Réponse Indicielle | Prépa ATS",
  description:
    "Simulateur interactif des systèmes du 1er et 2nd ordre (SLCI & Électrocinétique) : réponse indicielle temporelle et diagrammes de Bode asymptotiques et réels.",
};

export default function SimulateurBodePage() {
  return (
    <div className="max-w-5xl mx-auto px-8 py-10 space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-600 dark:bg-sky-950/60 dark:text-sky-400 border border-blue-200/80 dark:border-sky-800/60 mb-3">
          <Activity className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
          Labo SII &amp; Électrocinétique
        </span>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
          Diagrammes de Bode &amp; Réponse Indicielle
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Ajustez K, τ, ξ (ou Q) et ω₀ pour visualiser les réponses temporelle et fréquentielle.
        </p>
      </div>

      <BodeStepSimulator />
    </div>
  );
}