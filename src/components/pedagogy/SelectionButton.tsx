"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { getSelectedRange, readPassage, type Passage } from "@/lib/selection";

// Largeur et hauteur en rem, car le site grandit avec l'écran (176 × 40 px sur un écran ordinaire)
const WIDTH = 11;
const HEIGHT = 2.5;
const GAP = 10;

/** Bouton qui apparaît à côté du texte surligné. */
export default function SelectionButton({ onAsk }: { onAsk: (passage: Passage) => void }) {
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  // Gardé à part : sur téléphone, toucher le bouton peut effacer la sélection.
  const passage = useRef<Passage | null>(null);

  useEffect(() => {
    let pressed = false;
    let timer: ReturnType<typeof setTimeout>;

    const update = () => {
      const range = getSelectedRange();
      passage.current = range && readPassage(range);
      if (!range || !passage.current) return setPlace(null);
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
      if (rects.length === 0) return setPlace(null);
      const first = rects[0];
      const bottom = Math.max(...rects.map((rect) => rect.bottom));
      if (bottom < 0 || first.top > window.innerHeight) return setPlace(null);
      const last = rects.reduce((a, b) => (b.bottom >= a.bottom ? b : a));
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const width = WIDTH * rem;
      const height = HEIGHT * rem;
      // Sous le passage ; au-dessus s'il n'y a plus de place.
      const below = bottom + GAP;
      const fits = below + height + GAP < window.innerHeight;
      const top = fits ? below : Math.max(64, first.top - height - GAP);
      const center = fits ? (last.left + last.right) / 2 : (first.left + first.right) / 2;
      const left = Math.min(Math.max(GAP, center - width / 2), document.documentElement.clientWidth - width - GAP);
      setPlace({ left, top });
    };
    const schedule = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(update, delay);
    };

    // À la souris, on attend que le bouton soit relâché ; au doigt, que la sélection se stabilise.
    const onDown = (event: PointerEvent) => {
      pressed = event.pointerType === "mouse";
    };
    const onUp = () => {
      pressed = false;
      schedule(10);
    };
    const onSelection = () => {
      if (window.getSelection()?.isCollapsed) setPlace(null);
      if (!pressed) schedule(250);
    };
    const onScroll = () => {
      if (passage.current) schedule(0);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("selectionchange", onSelection);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("selectionchange", onSelection);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  if (!place) return null;
  return (
    <button
      type="button"
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        setPlace(null);
        if (passage.current) onAsk(passage.current);
      }}
      style={{ left: place.left, top: place.top, width: `${WIDTH}rem`, height: `${HEIGHT}rem` }}
      className="no-print fixed z-40 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-lg ring-2 ring-white dark:ring-slate-900 select-none cursor-pointer"
    >
      <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
      Demander à l&apos;IA
    </button>
  );
}
