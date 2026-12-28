import React from "react";
import type { Metadata } from "next";
import FourierNewton from "@/components/interactive/FourierNewton";

export const metadata: Metadata = {
  title: "Fourier et Newton",
  description: "Somme de Fourier, spectre et phénomène de Gibbs. Tangentes et étapes de la méthode de Newton.",
};

export default function SimulateurFourierPage() {
  return (
    <div className="page-wide space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Séries de Fourier et méthode de Newton</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Ajoute des harmoniques et regarde la somme approcher le signal, ou suis les tangentes de Newton jusqu&apos;à la solution.
        </p>
      </header>
      <FourierNewton />
    </div>
  );
}
