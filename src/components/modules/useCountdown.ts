"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Trois bips courts, sans fichier son. */
function beep() {
  try {
    const context = new AudioContext();
    [0, 0.35, 0.7].forEach((delay) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.value = 0.15;
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(context.currentTime + delay);
      oscillator.stop(context.currentTime + delay + 0.2);
    });
    setTimeout(() => context.close(), 1500);
  } catch {
    // Pas de son disponible : l'alerte à l'écran suffit.
  }
}

/**
 * Compte à rebours fondé sur l'heure de fin : il reste juste même si le téléphone
 * se met en veille ou si l'onglet passe en arrière-plan.
 */
export function useCountdown(onEnd?: () => void) {
  const [end, setEnd] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const callback = useRef(onEnd);
  callback.current = onEnd;

  useEffect(() => {
    if (end === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setEnd(null);
        beep();
        navigator.vibrate?.([200, 100, 200]);
        callback.current?.();
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [end]);

  const start = useCallback((seconds: number) => {
    setRemaining(seconds);
    setEnd(Date.now() + seconds * 1000);
  }, []);
  const stop = useCallback(() => setEnd(null), []);
  return { remaining, running: end !== null, start, stop };
}

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
