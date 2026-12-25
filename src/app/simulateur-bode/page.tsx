import React from "react";
import type { Metadata } from "next";
import BodeStepSimulator from "@/components/interactive/BodeStepSimulator";

export const metadata: Metadata = {
  title: "Simulateur de Bode",
  description: "Réponse à un échelon et diagrammes de Bode des systèmes du premier et du deuxième ordre.",
};

export default function SimulateurBodePage() {
  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Réponse à un échelon et diagrammes de Bode</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Change K, ξ, ω₀ ou τ et regarde les courbes bouger. Utile en SII et en électricité.
        </p>
      </header>
      <BodeStepSimulator />
    </div>
  );
}
