"use client";

import React, { useEffect, useState } from "react";

interface ReelProps {
  /** Titres qui défilent ; le dernier est celui qui a été tiré. */
  titles: string[];
  /** Durée du défilement, en millisecondes. */
  duration: number;
  onEnd?: () => void;
}

/** Tirage au sort : les titres défilent, puis ralentissent jusqu'au bon. Rien ne bouge si l'élève refuse les animations. */
export default function Reel({ titles, duration, onEnd }: ReelProps) {
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRolling(true);
      onEnd?.();
      return;
    }
    // La première image montre le premier titre, la suivante lance le mouvement.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setRolling(true)));
    const timer = setTimeout(() => onEnd?.(), duration + 80);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
    // Un seul tirage par affichage : le parent change la clé pour recommencer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const last = titles.length - 1;
  return (
    <span className="block h-7 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_18%,#000_82%,transparent)]">
      <span
        aria-hidden
        className="block will-change-transform motion-reduce:transition-none"
        style={{
          transform: `translateY(${rolling ? -1.75 * last : 0}rem)`,
          transition: `transform ${duration}ms cubic-bezier(0.12, 0.8, 0.2, 1)`,
        }}
      >
        {titles.map((title, index) => (
          <span key={index} className={`block h-7 truncate leading-7 ${index === last ? "" : "text-slate-500 dark:text-slate-400"}`}>
            {title}
          </span>
        ))}
      </span>
      <span className="sr-only">{titles[last]}</span>
    </span>
  );
}
