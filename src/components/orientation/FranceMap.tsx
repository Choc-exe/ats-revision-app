import React from "react";
import { MAP_HEIGHT, MAP_WIDTH, REGION_IDS, REGIONS, type RegionId } from "@/lib/france-map";

interface FranceMapProps {
  /** Classes de couleur d'une région. */
  color: (id: RegionId) => string;
  /** Texte écrit sur la région et sa couleur. */
  label?: (id: RegionId) => { text: string; color: string } | null;
  title?: (id: RegionId) => string;
  selected: (id: RegionId) => boolean;
  /** Contour d'une région, choisie ou non. */
  outline: { idle: string; selected: string };
  onSelect: (id: RegionId) => void;
  className?: string;
}

/**
 * Carte des régions, à cliquer. Elle double toujours une liste ou des boutons, seuls lus au clavier
 * et par les lecteurs d'écran.
 */
export default function FranceMap({ color, label, title, selected, outline, onSelect, className = "" }: FranceMapProps) {
  // Les régions choisies sont dessinées en dernier : leur contour passe par-dessus celui des voisines.
  const ids = [...REGION_IDS].sort((a, b) => Number(selected(a)) - Number(selected(b)));
  return (
    <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden="true" className={className}>
      {ids.map((id) => {
        const { path, center } = REGIONS[id];
        const text = label?.(id);
        return (
          <g key={id} onClick={() => onSelect(id)} className="cursor-pointer">
            <path
              d={path}
              strokeLinejoin="round"
              className={`${color(id)} ${selected(id) ? outline.selected : outline.idle} transition-[fill,opacity] duration-150 hover:opacity-75`}
            >
              {title && <title>{title(id)}</title>}
            </path>
            {text && (
              <text
                x={center[0]}
                y={center[1]}
                textAnchor="middle"
                dominantBaseline="central"
                className={`pointer-events-none text-[17px] font-extrabold tabular-nums ${text.color}`}
              >
                {text.text}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
