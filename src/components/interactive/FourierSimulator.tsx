"use client";

import React, { useMemo, useState } from "react";
import MathText from "@/components/mdx/MathText";
import Segmented from "@/components/layout/Segmented";
import { Chip, ResetButton, Results, Slider, Workbench } from "./controls";
import Plot, { fmt, GREY, RED } from "./Plot";

const { PI } = Math;

interface Signal {
  label: string;
  parity: string;
  decay: string;
  /** Valeur moyenne. */
  a0: number;
  /** Coefficient de rang n : devant un cosinus si le signal est pair, devant un sinus s'il est impair. */
  coefficient: (n: number) => number;
  odd: boolean;
  /** Moyenne du carré du signal. */
  power: number;
  /** Hauteur du saut, ou 0 si le signal est continu. */
  jump: number;
  /** Tracé exact sur [−2π, 2π]. */
  exact: [number, number][];
  definition: string;
  sum: string;
}

const SIGNALS: Record<string, Signal> = {
  square: {
    label: "Créneau",
    parity: "impair : des sinus",
    decay: "en 1/n",
    a0: 0,
    coefficient: (n) => (n % 2 === 1 ? 4 / (PI * n) : 0),
    odd: true,
    power: 1,
    jump: 2,
    exact: [[-2 * PI, 1], [-PI, 1], [-PI, -1], [0, -1], [0, 1], [PI, 1], [PI, -1], [2 * PI, -1]],
    definition: "$f(t) = 1$ sur $]0, \\pi[$ et $f(t) = -1$ sur $]-\\pi, 0[$",
    sum: "$$S_N(t) = \\frac{4}{\\pi}\\sum_{\\substack{1 \\le n \\le N \\\\ n \\text{ impair}}} \\frac{\\sin(nt)}{n}$$",
  },
  triangle: {
    label: "Triangle",
    parity: "pair : des cosinus",
    decay: "en 1/n²",
    a0: 0,
    coefficient: (n) => (n % 2 === 1 ? 8 / (PI * PI * n * n) : 0),
    odd: false,
    power: 1 / 3,
    jump: 0,
    exact: [[-2 * PI, 1], [-PI, -1], [0, 1], [PI, -1], [2 * PI, 1]],
    definition: "$f(t) = 1 - \\dfrac{2|t|}{\\pi}$ sur $[-\\pi, \\pi]$",
    sum: "$$S_N(t) = \\frac{8}{\\pi^2}\\sum_{\\substack{1 \\le n \\le N \\\\ n \\text{ impair}}} \\frac{\\cos(nt)}{n^2}$$",
  },
  sawtooth: {
    label: "Dent de scie",
    parity: "impair : des sinus",
    decay: "en 1/n",
    a0: 0,
    coefficient: (n) => ((n % 2 === 1 ? 1 : -1) * 2) / (PI * n),
    odd: true,
    power: 1 / 3,
    jump: 2,
    exact: [[-2 * PI, 0], [-PI, 1], [-PI, -1], [PI, 1], [PI, -1], [2 * PI, 0]],
    definition: "$f(t) = \\dfrac{t}{\\pi}$ sur $]-\\pi, \\pi[$",
    sum: "$$S_N(t) = \\frac{2}{\\pi}\\sum_{n=1}^{N} \\frac{(-1)^{n+1}}{n}\\,\\sin(nt)$$",
  },
  rectified: {
    label: "Sinus redressé",
    parity: "pair : des cosinus",
    decay: "en 1/n²",
    a0: 2 / PI,
    coefficient: (n) => (n % 2 === 0 ? -4 / (PI * (n * n - 1)) : 0),
    odd: false,
    power: 1 / 2,
    jump: 0,
    exact: Array.from({ length: 401 }, (_, i) => -2 * PI + (i * PI) / 100).map((t) => [t, Math.abs(Math.sin(t))]),
    definition: "$f(t) = |\\sin t|$",
    sum: "$$S_N(t) = \\frac{2}{\\pi} - \\frac{4}{\\pi}\\sum_{\\substack{2 \\le n \\le N \\\\ n \\text{ pair}}} \\frac{\\cos(nt)}{n^2 - 1}$$",
  },
};

const VIEWS = ["Somme", "Spectre"].map((label, id) => ({ id, label }));
const TICKS = ["−2π", "−π", "0", "π", "2π"].map((label, i) => ({ at: (i - 2) * PI, label }));
const MAX_RANK = 25;

/** Somme partielle d'une série de Fourier, son spectre, la part de la puissance (Parseval) et le dépassement près d'un saut. */
export default function FourierSimulator() {
  const [name, setName] = useState("square");
  const [rank, setRank] = useState(5);
  /** Courbe affichée sur téléphone. */
  const [view, setView] = useState(0);
  const signal = SIGNALS[name];

  const data = useMemo(() => {
    const ranks = Array.from({ length: rank }, (_, i) => i + 1);
    const wave = signal.odd ? Math.sin : Math.cos;
    const sum = (t: number) => ranks.reduce((total, n) => total + signal.coefficient(n) * wave(n * t), signal.a0);
    const points = Array.from({ length: 1201 }, (_, i) => -2 * PI + (4 * PI * i) / 1200).map((t) => [t, sum(t)] as [number, number]);
    const kept = ranks.reduce((total, n) => total + signal.coefficient(n) ** 2 / 2, signal.a0 ** 2) / signal.power;
    let top = -Infinity;
    for (let i = 0; i <= 4000; i++) top = Math.max(top, sum((i * PI) / 4000));
    return {
      points,
      // Arrondi vers le bas : la somme n'atteint jamais 100 %.
      kept: Math.floor(10000 * kept) / 100,
      overshoot: signal.jump ? (100 * (top - 1)) / signal.jump : 0,
      bars: [{ x: 0, y: signal.a0 }, ...ranks.map((n) => ({ x: n, y: Math.abs(signal.coefficient(n)) }))].filter(({ y }) => y > 0),
    };
  }, [rank, signal]);

  const low = name === "rectified" ? -0.2 : -1.4;
  const reset = () => {
    setName("square");
    setRank(5);
  };

  return (
    <Workbench
      settings={
        <>
          <div className="flex items-start gap-2">
            <div role="group" aria-label="Signal" className="flex-1 space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Signal de période 2π</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(SIGNALS).map(([id, { label }]) => (
                  <Chip key={id} active={id === name} onClick={() => setName(id)}>
                    {label}
                  </Chip>
                ))}
              </div>
            </div>
            <ResetButton onClick={reset} />
          </div>
          <Slider id="rang" label="Rang N de la somme" value={rank} min={1} max={MAX_RANK} step={1} onChange={setRank} presets={[1, 3, 5, 11, 25]} />
          <Results
            rows={[
              ["Parité", signal.parity],
              ["Valeur moyenne", signal.a0 ? "2/π ≈ 0,64" : "0"],
              ["Coefficients", signal.decay],
              ["Puissance gardée", `${fmt(data.kept)} %`],
              ...(signal.jump ? [["Dépassement", data.overshoot > 0 ? `${fmt(data.overshoot, 1)} % du saut` : "aucun"] as [string, string]] : []),
            ]}
          />
        </>
      }
      charts={
        <>
          <Segmented label="Courbe affichée" options={VIEWS} value={view} onChange={setView} className="lg:hidden" />
          <Plot
            hidden={view !== 0}
            title={`Signal f(t) et somme de Fourier de rang ${rank}`}
            xRange={[-2 * PI, 2 * PI]}
            yRange={[low, 1.4]}
            xTicks={TICKS}
            yTicks={(name === "rectified" ? [0, 0.5, 1] : [-1, 0, 1]).map((at) => ({ at, label: fmt(at) }))}
            xLabel="t"
            zero
            curves={[
              { color: GREY, dashed: true, points: signal.exact },
              { color: RED, points: data.points },
            ]}
          />
          <Plot
            hidden={view !== 1}
            title="Spectre : amplitude de chaque harmonique"
            xRange={[-0.6, MAX_RANK + 0.6]}
            yRange={[0, 1.4]}
            xTicks={[0, 1, 3, 5, 10, 15, 20, 25].map((at) => ({ at, label: String(at) }))}
            yTicks={[0, 0.5, 1].map((at) => ({ at, label: fmt(at) }))}
            xLabel="rang n (0 : valeur moyenne)"
            curves={[]}
            bars={data.bars}
          />
        </>
      }
      details={
        <>
          <p className="text-xs text-slate-600 dark:text-slate-400">Trait plein rouge : somme de Fourier. Tirets gris : signal exact.</p>
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Le calcul : {signal.label.toLowerCase()}</h2>
            <div className="math-flow text-base text-slate-900 dark:text-white">
              <MathText text={`${signal.definition}\n${signal.sum}`} />
            </div>
            <MathText
              text={
                signal.jump
                  ? "**Phénomène de Gibbs.** Au saut, la somme passe par la moyenne des deux côtés, ici $0$ (théorème de Dirichlet). Juste à côté, elle dépasse le signal. Quand $N$ augmente, ce dépassement se rapproche du saut, mais sa hauteur ne tend pas vers $0$ : il reste environ $9\\,\\%$ du saut."
                  : "**Signal continu.** La somme tend vers $f(t)$ pour tout $t$, sans dépassement qui reste. Les coefficients diminuent plus vite que pour un signal avec des sauts : quelques harmoniques suffisent."
              }
            />
          </section>
        </>
      }
    />
  );
}
