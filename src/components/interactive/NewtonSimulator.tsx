"use client";

import React, { useMemo, useState } from "react";
import CriticalFormula from "@/components/mdx/CriticalFormula";
import MathText from "@/components/mdx/MathText";
import { Chip, ResetButton, Results, Slider, Workbench } from "./controls";
import Plot, { fmt, GREY, INK, MATHS, TARGET, type Curve, type Mark } from "./Plot";

interface Equation {
  label: string;
  f: (x: number) => number;
  df: (x: number) => number;
  root: number;
  rootName: string;
  /** Plus grand point de départ proposé. */
  maxStart: number;
}

const EQUATIONS: Equation[] = [
  { label: "x² − 2 = 0", f: (x) => x * x - 2, df: (x) => 2 * x, root: Math.SQRT2, rootName: "√2", maxStart: 4 },
  { label: "cos x − x = 0", f: (x) => Math.cos(x) - x, df: (x) => -Math.sin(x) - 1, root: 0.7390851332151607, rootName: "α", maxStart: 3 },
];

/** Même programme que dans le cours d'informatique (chapitre 2). */
const PROGRAM = `\`\`\`python
def newton(f, df, x0, eps, nmax):
    assert eps > 0 and nmax > 0
    x = x0
    x_suiv = x - f(x) / df(x)
    n = 1
    while abs(x_suiv - x) > eps and n < nmax:
        x = x_suiv
        x_suiv = x - f(x) / df(x)
        n = n + 1
    return x_suiv
\`\`\``;

const DIGITS = 12;
const decimal = (x: number) => x.toFixed(DIGITS).replace(".", ",").replace("-", "−");
const EXPONENTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 0,000245 s'écrit 2,5·10⁻⁴. En dessous de 10⁻¹⁵, la machine n'est plus précise. */
function scientific(x: number): string {
  if (Math.abs(x) < 1e-15) return "< 10⁻¹⁵";
  const [mantissa, exponent] = x.toExponential(1).split("e");
  const power = Number(exponent);
  const digits = [...String(Math.abs(power))].map((digit) => EXPONENTS[Number(digit)]).join("");
  return `${mantissa.replace(".", ",").replace("-", "−")}${power ? `·10${power < 0 ? "⁻" : ""}${digits}` : ""}`;
}

/** Nombre dont les chiffres déjà exacts sont en gras. */
function Digits({ x, root }: { x: number; root: number }) {
  const [text, exact] = [decimal(x), decimal(root)];
  let common = 0;
  while (common < text.length && text[common] === exact[common]) common++;
  return (
    <span className="tabular-nums text-slate-500 dark:text-slate-400">
      <strong className="font-bold text-slate-900 dark:text-white">{text.slice(0, common)}</strong>
      {text.slice(common)}
    </span>
  );
}

/** Méthode de Newton : tangentes successives, tableau des étapes et programme. */
export default function NewtonSimulator() {
  const [choice, setChoice] = useState(0);
  const [start, setStart] = useState(3);
  const [count, setCount] = useState(3);
  const equation = EQUATIONS[choice];
  const { f, df, root } = equation;

  const { steps, xRange, yRange } = useMemo(() => {
    const steps = [start];
    for (let k = 0; k < count; k++) steps.push(steps[k] - f(steps[k]) / df(steps[k]));
    const [low, high] = [Math.min(0, root, ...steps), Math.max(root, ...steps)];
    const xRange: [number, number] = [low - 0.08 * (high - low), high + 0.12 * (high - low)];
    const heights = Array.from({ length: 101 }, (_, i) => f(xRange[0] + (i / 100) * (xRange[1] - xRange[0])));
    const [bottom, top] = [Math.min(...heights), Math.max(...heights)];
    return { steps, xRange, yRange: [bottom - 0.12 * (top - bottom), top + 0.05 * (top - bottom)] as [number, number] };
  }, [count, df, f, root, start]);

  const curve = Array.from({ length: 201 }, (_, i) => xRange[0] + (i / 200) * (xRange[1] - xRange[0])).map((x) => [x, f(x)] as [number, number]);
  // De l'axe jusqu'à la courbe, puis le long de la tangente jusqu'à l'axe.
  const path: Curve[] = steps.slice(0, -1).flatMap((x, k) => [
    { color: GREY, dashed: true, points: [[x, 0], [x, f(x)]] },
    { color: TARGET, width: 4, points: [[x, f(x)], [steps[k + 1], 0]] },
  ]);
  // Près de la solution, les points se confondent : seuls ceux qui se distinguent ont un nom.
  const marks: Mark[] = [];
  steps.forEach((x, k) => {
    if (marks.every((mark) => Math.abs(mark.x - x) > 0.07 * (xRange[1] - xRange[0])))
      marks.push({ x, y: 0, color: INK, label: `x${"₀₁₂₃₄₅₆"[k]}`, dropLine: false, side: f(x) > 0 ? "below" : "above" });
  });
  const ticks = (range: [number, number]) => {
    const wanted = (range[1] - range[0]) / 5;
    const power = 10 ** Math.floor(Math.log10(wanted));
    const step = [1, 2, 5, 10].map((m) => m * power).find((size) => size >= wanted) ?? wanted;
    const first = Math.ceil(range[0] / step);
    return Array.from({ length: Math.floor(range[1] / step) - first + 1 }, (_, i) => ({ at: (first + i) * step, label: fmt((first + i) * step) }));
  };
  const choose = (index: number) => {
    setChoice(index);
    setStart((x) => Math.min(x, EQUATIONS[index].maxStart));
  };
  const last = steps[steps.length - 1];

  return (
    <Workbench
      settings={
        <>
          <div className="flex items-start gap-2">
            <div role="group" aria-label="Équation" className="flex-1 space-y-1.5">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Équation à résoudre</p>
              <div className="flex flex-wrap gap-1.5">
                {EQUATIONS.map(({ label }, index) => (
                  <Chip key={label} active={index === choice} onClick={() => choose(index)}>
                    {label}
                  </Chip>
                ))}
              </div>
            </div>
            <ResetButton
              onClick={() => {
                setChoice(0);
                setStart(3);
                setCount(3);
              }}
            />
          </div>
          <Slider id="depart" label="Point de départ x₀" value={start} min={0.5} max={equation.maxStart} step={0.1} onChange={setStart} presets={[0.5, 1, 2, 3]} />
          <Slider id="etapes" label="Nombre d'étapes" value={count} min={1} max={6} step={1} onChange={setCount} />
          <Results
            rows={[
              ["Solution", `${equation.rootName} ≈ ${fmt(root, 6)}`],
              [`Après ${count} étape${count > 1 ? "s" : ""}`, fmt(last, 6)],
              ["Erreur", scientific(Math.abs(last - root))],
            ]}
          />
        </>
      }
      charts={
        <Plot
          title="Chaque tangente coupe l'axe au point suivant"
          xRange={xRange}
          yRange={yRange}
          xTicks={ticks(xRange)}
          yTicks={ticks(yRange)}
          xLabel="x"
          zero
          curves={[...path, { color: MATHS, points: curve }]}
          marks={marks}
        />
      }
      details={
        <>
          <p className="text-xs text-slate-600 dark:text-slate-400">Violet : courbe de f. Jaune : tangentes. Tirets gris : on remonte de l&apos;axe à la courbe.</p>
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4">
            <h2 className="px-4 text-base font-extrabold text-slate-900 dark:text-white">Étape par étape</h2>
            <p className="px-4 text-sm text-slate-600 dark:text-slate-400">
              En gras, les chiffres déjà exacts. Près de la solution, leur nombre double à peu près à chaque étape.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                  <tr>
                    {["k", "x_k", "f(x_k)", "|x_k - \\alpha|"].map((title, index) => (
                      <th key={title} scope="col" className={`px-2 first:pl-4 last:pr-4 py-2 font-semibold ${index === 2 ? "max-sm:hidden" : ""}`}>
                        {index === 3 && <span className="max-sm:hidden">Erreur </span>}
                        <MathText text={`$${title}$`} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {steps.map((x, k) => (
                    <tr key={k} className="text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <td className="pl-4 px-2 py-2 font-bold tabular-nums">{k}</td>
                      <td className="px-2 py-2">
                        <Digits x={x} root={root} />
                      </td>
                      <td className="px-2 py-2 tabular-nums max-sm:hidden">{scientific(f(x))}</td>
                      <td className="px-2 pr-4 py-2 tabular-nums">{scientific(Math.abs(x - root))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <CriticalFormula title="Méthode de Newton">
            <MathText text={`$$x_{k+1} = x_k - \\frac{f(x_k)}{f'(x_k)}$$\n${PROGRAM}`} />
          </CriticalFormula>
        </>
      }
    />
  );
}
