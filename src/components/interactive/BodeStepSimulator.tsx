"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

const RED = "#dc2626";
const GREEN = "#16a34a";
const GREY = "#64748b";

/** Nombre à la française, sans zéros inutiles : 1000, 12,5, 0,35. */
function fmt(value: number, decimals = 2): string {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: decimals }).replace("-", "−");
}
/** Trois chiffres significatifs, pour les pulsations et les durées. */
function fmt3(value: number): string {
  return value.toLocaleString("fr-FR", { maximumSignificantDigits: 3 }).replace("-", "−");
}

interface Curve {
  color: string;
  dashed?: boolean;
  points: [number, number][];
}
interface Tick {
  at: number;
  label: string;
}
interface Mark {
  x: number;
  y: number;
  color: string;
  label: string;
  dropLine?: boolean;
}

interface PlotProps {
  title: string;
  xRange: [number, number];
  yRange: [number, number];
  xTicks: Tick[];
  yTicks: Tick[];
  xLabel: string;
  curves: Curve[];
  marks?: Mark[];
  band?: [number, number];
  /** Masqué sur téléphone quand une autre courbe est choisie. */
  hidden?: boolean;
}

/**
 * Graphique dessiné à la largeur réelle de l'écran : les textes gardent la même taille sur téléphone.
 * Sur un grand écran, le dessin grandit avec le reste du site.
 */
function Plot({ title, xRange, yRange, xTicks, yTicks, xLabel, curves, marks = [], band, hidden }: PlotProps) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
      setWidth(Math.max(260, entry.contentRect.width / scale));
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const height = Math.round(Math.min(377, Math.max(233, width / 1.618)));
  const [left, right, top, bottom] = [52, 14, 12, 40];
  const toX = (x: number) => left + ((x - xRange[0]) / (xRange[1] - xRange[0])) * (width - left - right);
  const toY = (y: number) => height - bottom - ((y - yRange[0]) / (yRange[1] - yRange[0])) * (height - top - bottom);
  const path = (points: [number, number][]) =>
    points.map(([x, y], i) => `${i ? "L" : "M"}${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`).join("");

  return (
    <figure className={`space-y-1 ${hidden ? "max-lg:hidden" : ""}`}>
      <figcaption className="text-sm font-bold text-slate-900 dark:text-white">{title}</figcaption>
      <div ref={box} className="schema-canvas rounded-xl bg-white border border-slate-200 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ height: `${height / 16}rem` }}
          role="img"
          aria-label={title}
          className="block w-full"
        >
          {band && (
            <rect
              x={left}
              y={toY(band[1])}
              width={width - left - right}
              height={toY(band[0]) - toY(band[1])}
              fill="#dcfce7"
            />
          )}
          {yTicks.map((tick) => (
            <g key={tick.at}>
              <line x1={left} x2={width - right} y1={toY(tick.at)} y2={toY(tick.at)} stroke="#e2e8f0" />
              <text x={left - 6} y={toY(tick.at) + 4} textAnchor="end" fontSize="12" fill="#334155">
                {tick.label}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <g key={tick.at}>
              <line x1={toX(tick.at)} x2={toX(tick.at)} y1={top} y2={height - bottom} stroke="#e2e8f0" />
              <text x={toX(tick.at)} y={height - bottom + 16} textAnchor="middle" fontSize="12" fill="#334155">
                {tick.label}
              </text>
            </g>
          ))}
          <path
            d={`M${left} ${top}V${height - bottom}H${width - right}`}
            fill="none"
            stroke="#334155"
            strokeWidth="1.5"
          />
          <text x={(left + width - right) / 2} y={height - 6} textAnchor="middle" fontSize="12" fill="#334155">
            {xLabel}
          </text>
          {curves.map((curve, i) => (
            <path
              key={i}
              d={path(curve.points)}
              fill="none"
              stroke={curve.color}
              strokeWidth={curve.dashed ? 1.8 : 2.5}
              strokeDasharray={curve.dashed ? "6 4" : undefined}
            />
          ))}
          {marks.map((mark) => {
            const x = toX(mark.x);
            const onRight = x < width * 0.6;
            return (
              <g key={mark.label}>
                {mark.dropLine !== false && (
                  <line x1={x} x2={x} y1={toY(mark.y)} y2={height - bottom} stroke={mark.color} strokeDasharray="3 3" />
                )}
                <circle cx={x} cy={toY(mark.y)} r="4" fill={mark.color} stroke="#fff" />
                <text
                  x={onRight ? x + 8 : x - 8}
                  y={Math.max(top + 10, toY(mark.y) - 7)}
                  textAnchor={onRight ? "start" : "end"}
                  fontSize="12"
                  fontWeight="700"
                  fill={mark.color}
                  stroke="#fff"
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {mark.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

interface SliderProps {
  id: string;
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  /** Curseur logarithmique, pour les grandeurs qui couvrent plusieurs décades. */
  log?: boolean;
  onChange: (value: number) => void;
  presets?: number[];
}

function Slider({ id, label, unit, value, min, max, log, onChange, presets = [] }: SliderProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const position = log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min);
  const fromPosition = (p: number) => (log ? min * (max / min) ** p : min + p * (max - min));
  const commit = () => {
    const parsed = Number.parseFloat((draft ?? "").replace(",", "."));
    if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
    setDraft(null);
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          {label}
        </label>
        <span className="inline-flex items-center gap-1 text-sm text-slate-600 dark:text-slate-400">
          <input
            aria-label={`${label}, valeur exacte`}
            inputMode="decimal"
            value={draft ?? fmt3(value).replace(/\s/g, "")}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => draft !== null && commit()}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-right text-base sm:text-sm font-bold text-slate-900 dark:text-white"
          />
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.005}
        value={Math.min(1, Math.max(0, position))}
        onChange={(event) => onChange(Number(fromPosition(Number(event.target.value)).toPrecision(2)))}
        style={{ "--range-progress": `${Math.min(100, Math.max(0, position * 100)).toFixed(1)}%` } as React.CSSProperties}
        className="ats-range-slider"
      />
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                Math.abs(value - preset) < 1e-3
                  ? "border-blue-600 bg-blue-50 text-blue-800"
                  : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {fmt(preset, 3)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const DEFAULTS = { K: 1, E0: 1, tau: 0.5, w0: 10, xi: 0.35 };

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
      return order === 1
        ? db - 10 * Math.log10(1 + u * u)
        : db - 10 * Math.log10((1 - u * u) ** 2 + (2 * xi * u) ** 2);
    };
    const phase = (x: number) => {
      const u = 10 ** x;
      return (-(order === 1 ? Math.atan(u) : Math.atan2(2 * xi * u, 1 - u * u)) * 180) / Math.PI;
    };
    const resonance =
      order === 2 && xi < Math.SQRT1_2
        ? { w: w0 * Math.sqrt(1 - 2 * xi * xi), db: db - 20 * Math.log10(2 * xi * root) }
        : null;
    return { final, overshoot, tPeak: overshoot ? Math.PI / (w0 * root) : 0, tick, tMax, stepPoints, tr, wc, db, slope, logs, gain, phase, resonance };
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
          [
            "Résonance",
            data.resonance ? `${fmt3(data.resonance.w)} rad/s, ${fmt(data.resonance.db, 1)} dB` : "aucune",
          ],
          ["Gain à ω₀", `${fmt(data.db - 20 * Math.log10(2 * xi), 1)} dB, phase −90°`],
        ] as [string, string][])
      : ([["Gain à 1/τ", `${fmt(data.db - 3.01, 1)} dB, phase −45°`]] as [string, string][])),
  ];

  return (
    <div className="grid lg:grid-cols-[20rem_minmax(0,1fr)] gap-5 items-start">
      <section className="order-2 lg:order-1 lg:sticky lg:top-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex items-center gap-2">
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={order === n}
              onClick={() => setOrder(n)}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                order === n
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              }`}
            >
              {n === 1 ? "1er ordre" : "2e ordre"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setParams(DEFAULTS)}
            aria-label="Remettre les valeurs de départ"
            title="Remettre les valeurs de départ"
            className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
        {order === 2 ? (
          <>
            <Slider id="xi" label="Amortissement ξ" value={xi} min={0.05} max={5} log onChange={set("xi")} presets={[0.25, 0.43, 0.7, 1, 2]} />
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Facteur de qualité Q = 1/(2ξ) = <strong>{fmt3(1 / (2 * xi))}</strong>
            </p>
            <Slider id="w0" label="Pulsation propre ω₀" unit="rad/s" value={w0} min={1} max={100} log onChange={set("w0")} presets={[1, 10, 100]} />
          </>
        ) : (
          <Slider id="tau" label="Constante de temps τ" unit="s" value={tau} min={0.01} max={10} log onChange={set("tau")} presets={[0.1, 0.5, 1, 2]} />
        )}
        <Slider id="k" label="Gain statique K" value={K} min={0.1} max={10} log onChange={set("K")} presets={[0.5, 1, 2, 10]} />
        <Slider id="e0" label="Échelon d'entrée E₀" value={E0} min={0.5} max={10} log onChange={set("E0")} presets={[1, 5, 10]} />
        <dl className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5 text-sm">
          {results.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-3">
              <dt className="text-slate-600 dark:text-slate-400">{name}</dt>
              <dd className="font-semibold text-right text-slate-900 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="order-1 lg:order-2 min-w-0 space-y-4 max-lg:sticky max-lg:top-14 max-lg:z-10 max-lg:bg-slate-50 max-lg:dark:bg-[#0b0f19] max-lg:pb-2">
        <div className="lg:hidden flex rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden">
          {["Échelon", "Gain", "Phase"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === i}
              onClick={() => setView(i)}
              className={`flex-1 py-2 text-sm font-bold cursor-pointer ${
                view === i ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900" : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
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
              ? [{ color: GREY, dashed: true, points: [[0, 0], [tau, data.final]] as [number, number][] }]
              : []),
            { color: RED, points: data.stepPoints },
          ]}
          marks={
            order === 1
              ? [
                  { x: tau, y: 0.632 * data.final, color: RED, label: "τ : 63 %" },
                  { x: 3 * tau, y: 0.95 * data.final, color: GREEN, label: "3τ : 95 %" },
                ]
              : data.overshoot > 0.0005
                ? [
                    {
                      x: data.tPeak,
                      y: data.final * (1 + data.overshoot),
                      color: RED,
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
            { color: RED, points: data.logs.map((x) => [x, data.gain(x)]) },
          ]}
          marks={
            data.resonance
              ? [
                  {
                    x: Math.log10(data.resonance.w / data.wc),
                    y: data.resonance.db,
                    color: RED,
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
            { color: RED, points: data.logs.map((x) => [x, data.phase(x)]) },
          ]}
          marks={[{ x: 0, y: floor / 2, color: RED, label: `${wcName} : ${fmt(floor / 2)}°` }]}
        />
        <p className="max-lg:hidden text-xs text-slate-600 dark:text-slate-400">
          Traits pleins rouges : courbes réelles. Tirets gris : asymptotes{order === 1 ? " et tangente à l'origine" : ""}.
        </p>
      </div>
    </div>
  );
}
