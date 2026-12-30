"use client";

import React, { useEffect, useId, useRef, useState } from "react";

/** Courbe étudiée, à la couleur de la matière. Le rouge reste aux formules à savoir. Le fond est clair, même en mode sombre. */
export const SII = "#c2570c";
export const MATHS = "#7008e7";
/** Référence de la courbe : valeur finale, signal à approcher, tangente. En jaune, comme la consigne de l'accueil. */
export const TARGET = "#ffb900";
export const GREEN = "#16a34a";
export const GREY = "#64748b";
export const INK = "#334155";

/** Nombre à la française, sans zéros inutiles : 1000, 12,5, 0,35. */
export function fmt(value: number, decimals = 2): string {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: decimals }).replace("-", "−");
}
/** Trois chiffres significatifs, pour les pulsations et les durées. */
export function fmt3(value: number): string {
  return value.toLocaleString("fr-FR", { maximumSignificantDigits: 3 }).replace("-", "−");
}

export interface Curve {
  color: string;
  dashed?: boolean;
  /** Épaisseur du trait. Par défaut : 3, ou 1,8 en tirets. */
  width?: number;
  points: [number, number][];
}
export interface Tick {
  at: number;
  label: string;
}
export interface Mark {
  x: number;
  y: number;
  color: string;
  label: string;
  dropLine?: boolean;
  /** Place du texte : centré au-dessus ou en dessous du point, ou à droite et plus bas. Sans précision : à côté, un peu au-dessus. */
  side?: "above" | "below" | "right";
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
  /** Bâtons partant de zéro, pour un spectre (maths). */
  bars?: { x: number; y: number }[];
  /** Trace l'axe horizontal à y = 0, et pas seulement en bas. */
  zero?: boolean;
  /** Masqué sur téléphone quand une autre courbe est choisie. */
  hidden?: boolean;
}

/**
 * Graphique dessiné à la largeur réelle de l'écran : les textes gardent la même taille sur téléphone.
 * Sur un grand écran, le dessin grandit avec le reste du site.
 */
export default function Plot({ title, xRange, yRange, xTicks, yTicks, xLabel, curves, marks = [], band, bars = [], zero, hidden }: PlotProps) {
  const clip = useId();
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
              <text
                x={Math.min(toX(tick.at), width - 3 - 3.4 * tick.label.length)}
                y={height - bottom + 16}
                textAnchor="middle"
                fontSize="12"
                fill="#334155"
              >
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
          {zero && <line x1={left} x2={width - right} y1={toY(0)} y2={toY(0)} stroke="#334155" />}
          <clipPath id={clip}>
            <rect x={left} y={top} width={width - left - right} height={height - top - bottom} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {bars.map((bar) => (
              <line key={bar.x} x1={toX(bar.x)} x2={toX(bar.x)} y1={toY(0)} y2={toY(bar.y)} stroke={MATHS} strokeWidth="5" />
            ))}
            {curves.map((curve, i) => (
              <path
                key={i}
                d={path(curve.points)}
                fill="none"
                stroke={curve.color}
                strokeWidth={curve.width ?? (curve.dashed ? 1.8 : 3)}
                strokeLinejoin="round"
                strokeDasharray={curve.dashed ? "6 4" : undefined}
              />
            ))}
          </g>
          {marks.map((mark) => {
            const x = toX(mark.x);
            const onRight = mark.side === "right" || x < width * 0.6;
            const centered = mark.side === "above" || mark.side === "below";
            const under = mark.side === "below" || mark.side === "right";
            return (
              <g key={mark.label}>
                {mark.dropLine !== false && (
                  <line x1={x} x2={x} y1={toY(mark.y)} y2={height - bottom} stroke={mark.color} strokeDasharray="3 3" />
                )}
                <circle cx={x} cy={toY(mark.y)} r="4" fill={mark.color} stroke="#fff" />
                <text
                  x={centered ? x : onRight ? x + 8 : x - 8}
                  y={under ? toY(mark.y) + 18 : Math.max(top + 10, toY(mark.y) - (centered ? 10 : 7))}
                  textAnchor={centered ? "middle" : onRight ? "start" : "end"}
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
