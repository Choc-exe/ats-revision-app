"use client";

import React, { useMemo, useState } from "react";
import Segmented from "@/components/layout/Segmented";
import { ResetButton, Results, Slider, Workbench } from "./controls";
import Plot, { fmt, fmt3, GREEN, GREY, SII, TARGET, type Tick } from "./Plot";

const DEFAULTS = { K: 1, E0: 1, tau: 0.5, w0: 10, xi: 0.35 };
const ORDERS = [
  { id: 1, label: "1er ordre" },
  { id: 2, label: "2e ordre" },
] as const;
/** Sur téléphone, une seule courbe à la fois. */
const VIEWS = ["Échelon", "Gain", "Phase"].map((label, id) => ({ id, label }));

/** Réponse indicielle d'un deuxième ordre, pour les trois régimes. */
function secondOrderStep(t: number, w0: number, xi: number): number {
  if (Math.abs(xi - 1) < 1e-3) return 1 - (1 + w0 * t) * Math.exp(-w0 * t);
  if (xi < 1) {
    const root = Math.sqrt(1 - xi * xi);
    return 1 - Math.exp(-xi * w0 * t) * (Math.cos(w0 * root * t) + (xi / root) * Math.sin(w0 * root * t));
  }
  const root = Math.sqrt(xi * xi - 1);
  const [r1, r2] = [-w0 * (xi - root), -w0 * (xi + root)];
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

export default function BodeStepSimulator() {
  const [order, setOrder] = useState<1 | 2>(2);
  const [params, setParams] = useState(DEFAULTS);
  /** Courbe affichée sur téléphone, où une seule tient avec les réglages. */
  const [view, setView] = useState(0);
  const { K, E0, tau, w0, xi } = params;
  const set = (key: keyof typeof DEFAULTS) => (value: number) => setParams((p) => ({ ...p, [key]: value }));

  const data = useMemo(() => {
    const final = K * E0;
    const root = xi < 1 ? Math.sqrt(1 - xi * xi) : 0;
    const overshoot = order === 2 && xi < 0.999 ? Math.exp((-Math.PI * xi) / root) : 0;
    const step = (t: number) => final * (order === 1 ? 1 - Math.exp(-t / tau) : secondOrderStep(t, w0, xi));

    // Durée affichée : environ le temps d'établissement, arrondi à une graduation simple.
    const slowest = order === 1 ? tau : xi < 1 ? 1 / (xi * w0) : 1 / (w0 * (xi - Math.sqrt(xi * xi - 1)));
    const wanted = Math.max(5 * slowest, order === 2 ? 6 / w0 : 0);
    const power = 10 ** Math.floor(Math.log10(wanted / 4));
    const tick = [1, 2, 5, 10].map((m) => m * power).find((s) => wanted / s <= 5) ?? 10 * power;
    const tMax = Math.ceil(wanted / tick - 1e-9) * tick;
    const times = Array.from({ length: 401 }, (_, i) => (i / 400) * tMax);
    const stepPoints = times.map((t) => [t, step(t)] as [number, number]);

    // Temps de réponse à 5 % : dernier instant hors de la bande, sur un temps long et fin.
    const horizon = 10 * slowest + 20 / (order === 1 ? 1 / tau : w0);
    let tr = 0;
    for (let i = 0; i <= 20000; i++) {
      const t = (i / 20000) * horizon;
      if (Math.abs(step(t) / final - 1) > 0.05) tr = t;
    }

    const wc = order === 1 ? 1 / tau : w0;
    const db = 20 * Math.log10(K);
    const slope = order === 1 ? 20 : 40;
    const logs = Array.from({ length: 401 }, (_, i) => -2 + i / 100);
    const gain = (x: number) => {
      const u = 10 ** x;
      return order === 1 ? db - 10 * Math.log10(1 + u * u) : db - 10 * Math.log10((1 - u * u) ** 2 + (2 * xi * u) ** 2);
    };
    const phase = (x: number) => {
      const u = 10 ** x;
      return (-(order === 1 ? Math.atan(u) : Math.atan2(2 * xi * u, 1 - u * u)) * 180) / Math.PI;
    };
    const resonance =
      order === 2 && xi < Math.SQRT1_2
        ? { w: w0 * Math.sqrt(1 - 2 * xi * xi), db: db - 20 * Math.log10(2 * xi * root) }
        : null;
    return {
      final,
      overshoot,
      tPeak: overshoot ? Math.PI / (w0 * root) : 0,
      tick,
      tMax,
      stepPoints,
      tr,
      wc,
      db,
      slope,
      logs,
      gain,
      phase,
      resonance,
    };
  }, [order, K, E0, tau, w0, xi]);

  const wcName = order === 1 ? "1/τ" : "ω₀";
  const decades = [-2, -1, 0, 1, 2].map((d) => ({ at: d, label: fmt3(data.wc * 10 ** d) }));
  const yTop = data.final * Math.max(1.3, (1 + data.overshoot) * 1.12);
  const gainTop = Math.ceil((Math.max(data.db, data.resonance?.db ?? data.db) + 3) / 20) * 20;
  const gainBottom = Math.floor((data.db - 2 * data.slope - 2) / 20) * 20;
  const gainStep = gainTop - gainBottom > 100 ? 40 : 20;
  const gainTicks: Tick[] = [];
  for (let g = gainTop; g >= gainBottom; g -= gainStep) gainTicks.push({ at: g, label: fmt(g) });
  const floor = order === 1 ? -90 : -180;

  const results: [string, string][] = [
    [
      "Régime",
      order === 1 ? "premier ordre" : xi < 0.999 ? "pseudo-périodique" : xi < 1.001 ? "critique" : "apériodique",
    ],
    ["Valeur finale", fmt(data.final)],
    ["Temps de réponse à 5 %", `${fmt3(data.tr)} s`],
    ...(order === 2
      ? ([
          [
            "Premier dépassement",
            data.overshoot > 0.0005 ? `${fmt(100 * data.overshoot, 1)} % à t = ${fmt3(data.tPeak)} s` : "aucun",
          ],
          ["Résonance", data.resonance ? `${fmt3(data.resonance.w)} rad/s, ${fmt(data.resonance.db, 1)} dB` : "aucune"],
          ["Gain à ω₀", `${fmt(data.db - 20 * Math.log10(2 * xi), 1)} dB, phase −90°`],
        ] as [string, string][])
      : ([["Gain à 1/τ", `${fmt(data.db - 3.01, 1)} dB, phase −45°`]] as [string, string][])),
  ];

  return (
    <Workbench
      settings={
        <>
          <div className="flex items-center gap-2">
            <Segmented label="Ordre du système" options={ORDERS} value={order} onChange={setOrder} className="flex-1" />
            <ResetButton onClick={() => setParams(DEFAULTS)} />
          </div>
          {order === 2 ? (
            <>
              <Slider
                id="xi"
                label="Amortissement ξ"
                value={xi}
                min={0.05}
                max={5}
                log
                onChange={set("xi")}
                presets={[0.25, 0.43, 0.7, 1, 2]}
              />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Facteur de qualité Q = 1/(2ξ) = <strong>{fmt3(1 / (2 * xi))}</strong>
              </p>
              <Slider
                id="w0"
                label="Pulsation propre ω₀"
                unit="rad/s"
                value={w0}
                min={1}
                max={100}
                log
                onChange={set("w0")}
                presets={[1, 10, 100]}
              />
            </>
          ) : (
            <Slider
              id="tau"
              label="Constante de temps τ"
              unit="s"
              value={tau}
              min={0.01}
              max={10}
              log
              onChange={set("tau")}
              presets={[0.1, 0.5, 1, 2]}
            />
          )}
          <Slider
            id="k"
            label="Gain statique K"
            value={K}
            min={0.1}
            max={10}
            log
            onChange={set("K")}
            presets={[0.5, 1, 2, 10]}
          />
          <Slider
            id="e0"
            label="Échelon d'entrée E₀"
            value={E0}
            min={0.5}
            max={10}
            log
            onChange={set("E0")}
            presets={[1, 5, 10]}
          />
          <Results rows={results} />
        </>
      }
      charts={
        <>
          <Segmented label="Courbe affichée" options={VIEWS} value={view} onChange={setView} className="lg:hidden" />
          <Plot
            hidden={view !== 0}
            title="Réponse à un échelon s(t), avec la bande à ±5 %"
            xRange={[0, data.tMax]}
            yRange={[0, yTop]}
            xTicks={Array.from({ length: Math.round(data.tMax / data.tick) + 1 }, (_, i) => ({
              at: i * data.tick,
              label: fmt3(i * data.tick),
            }))}
            yTicks={[
              { at: 0, label: "0" },
              { at: data.final / 2, label: fmt3(data.final / 2) },
              { at: data.final, label: fmt3(data.final) },
            ]}
            xLabel="t (s)"
            band={[0.95 * data.final, 1.05 * data.final]}
            curves={[
              ...(order === 1
                ? [
                    {
                      color: GREY,
                      dashed: true,
                      points: [
                        [0, 0],
                        [tau, data.final],
                      ] as [number, number][],
                    },
                  ]
                : []),
              { color: TARGET, width: 4, points: [[0, data.final], [data.tMax, data.final]] },
              { color: SII, points: data.stepPoints },
            ]}
            marks={
              order === 1
                ? [
                    { x: tau, y: 0.632 * data.final, color: SII, label: "τ : 63 %", side: "right" },
                    { x: 3 * tau, y: 0.95 * data.final, color: GREEN, label: "3τ : 95 %", side: "right" },
                  ]
                : data.overshoot > 0.0005
                  ? [
                      {
                        x: data.tPeak,
                        y: data.final * (1 + data.overshoot),
                        color: SII,
                        label: `D₁ = ${fmt(100 * data.overshoot, 1)} %`,
                      },
                    ]
                  : []
            }
          />
          <Plot
            hidden={view !== 1}
            title={`Gain (dB) et asymptotes : pente −${data.slope} dB par décade après ${wcName}`}
            xRange={[-2, 2]}
            yRange={[gainBottom, gainTop]}
            xTicks={decades}
            yTicks={gainTicks}
            xLabel="ω (rad/s), échelle logarithmique"
            curves={[
              {
                color: GREY,
                dashed: true,
                points: [
                  [-2, data.db],
                  [0, data.db],
                  [2, data.db - 2 * data.slope],
                ],
              },
              { color: SII, points: data.logs.map((x) => [x, data.gain(x)]) },
            ]}
            marks={
              data.resonance
                ? [
                    {
                      x: Math.log10(data.resonance.w / data.wc),
                      y: data.resonance.db,
                      color: SII,
                      label: "résonance",
                      dropLine: false,
                    },
                  ]
                : []
            }
          />
          <Plot
            hidden={view !== 2}
            title="Phase (degrés)"
            xRange={[-2, 2]}
            yRange={[floor - 10, 10]}
            xTicks={decades}
            yTicks={(order === 1 ? [0, -45, -90] : [0, -90, -180]).map((p) => ({ at: p, label: `${fmt(p)}°` }))}
            xLabel="ω (rad/s), échelle logarithmique"
            curves={[
              {
                color: GREY,
                dashed: true,
                points: [
                  [-2, 0],
                  [0, 0],
                  [0, floor],
                  [2, floor],
                ],
              },
              { color: SII, points: data.logs.map((x) => [x, data.phase(x)]) },
            ]}
            marks={[{ x: 0, y: floor / 2, color: SII, label: `${wcName} : ${fmt(floor / 2)}°` }]}
          />
          <p className="max-lg:hidden text-xs text-slate-600 dark:text-slate-400">
            Orange : courbes réelles. Jaune : valeur finale. Tirets gris : asymptotes
            {order === 1 ? " et tangente à l'origine" : ""}.
          </p>
        </>
      }
    />
  );
}
