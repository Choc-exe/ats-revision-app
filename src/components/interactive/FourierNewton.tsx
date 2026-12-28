"use client";

import React, { useState } from "react";
import Segmented from "@/components/layout/Segmented";
import FourierSimulator from "./FourierSimulator";
import NewtonSimulator from "./NewtonSimulator";

const WORKSHOPS = [
  { id: "fourier", label: "Séries de Fourier" },
  { id: "newton", label: "Méthode de Newton" },
] as const;

export default function FourierNewton() {
  const [workshop, setWorkshop] = useState<(typeof WORKSHOPS)[number]["id"]>("fourier");
  return (
    <>
      <Segmented tabs label="Simulateur" options={WORKSHOPS} value={workshop} onChange={setWorkshop} className="sm:max-w-md" />
      {workshop === "fourier" ? <FourierSimulator /> : <NewtonSimulator />}
    </>
  );
}
