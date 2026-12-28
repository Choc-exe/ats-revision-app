"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Upload, WifiOff } from "lucide-react";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { exportProgress, importProgress, PROGRESS_CHANGED } from "@/lib/srs-storage";
import { useAccount } from "@/components/home/useAccount";

const button =
  "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-blue-500 disabled:opacity-50 cursor-pointer";

const TOOL_PAGES = [
  "/",
  "/agent",
  "/devoirs",
  "/examen",
  "/entrainement-anglais",
  "/kholle",
  "/annales",
  "/concours-blanc",
  "/orientation",
  "/formulaires",
  "/carnet-erreurs",
  "/cartes-du-jour",
  "/simulateur-bode",
  "/simulateur-fourier",
  "/api/questions",
  "/api/cartes",
  "/api/anglais",
  "/api/recherche",
];

/** Sauvegarde de la progression dans un fichier, et téléchargement du site pour réviser sans connexion. */
export default function ProgressBackup({ onImported }: { onImported: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const { account } = useAccount();
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [offline, setOffline] = useState<string | null>(null);
  const [canDownload, setCanDownload] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.getRegistration().then((registration) => setCanDownload(Boolean(registration)));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "download") return;
      const { done, total, failed } = event.data;
      setOffline(
        done < total
          ? `Téléchargement : ${done} / ${total}`
          : failed > 0
            ? `Terminé, mais ${failed} page${failed > 1 ? "s" : ""} manque${failed > 1 ? "nt" : ""}. Réessaie avec une meilleure connexion.`
            : "Terminé : le site se lit maintenant sans connexion."
      );
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  const save = () => {
    const url = URL.createObjectURL(new Blob([exportProgress()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `progression-ats-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: "Fichier enregistré. Garde-le pour retrouver ta progression ou la passer sur un autre appareil." });
  };

  const restore = async (file: File) => {
    try {
      if (file.size > 10_000_000) throw new Error("Ce fichier est trop gros pour être une sauvegarde du site.");
      const { cards, mistakes } = importProgress(await file.text());
      setMessage({ text: `Progression ajoutée : ${cards} cartes et ${mistakes} erreurs.` });
      onImported();
      window.dispatchEvent(new Event(PROGRESS_CHANGED));
    } catch (error) {
      setMessage({ text: (error as Error).message, error: true });
    }
  };

  const downloadSite = async () => {
    const registration = await navigator.serviceWorker.ready;
    const chapters = ATS_CURRICULUM.flatMap((s) =>
      s.chapters.flatMap((c) =>
        ["cours", "synthese", "flashcards", "qcm", "exercices", "ds"].map((tab) => `/${s.id}/${c.id}/${tab}`)
      )
    );
    const sheets = ATS_CURRICULUM.map((s) => `/formulaires/${s.id}`);
    // Seules les pages qui existent sont demandées : la liste vient du site lui-même.
    const existing = new Set<string>(await fetch("/api/pages").then((response) => response.json()));
    const urls = [...TOOL_PAGES, ...[...chapters, ...sheets].filter((path) => existing.has(path))];
    setOffline(`Téléchargement : 0 / ${urls.length}`);
    registration.active?.postMessage({ type: "download", urls });
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">Sauvegarde et hors ligne</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {account
          ? `Ta progression est dans ce navigateur et sur ton compte ${account.name}. Le fichier sert de copie de secours.`
          : "Ta progression reste dans ce navigateur. Safari l'efface si tu l'utilises 7 jours sans ouvrir ce site : enregistre un fichier de temps en temps."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={save} className={button}>
          <Download className="w-4 h-4" /> Exporter ma progression
        </button>
        <button type="button" onClick={() => input.current?.click()} className={button}>
          <Upload className="w-4 h-4" /> Importer
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          aria-label="Fichier de progression"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) restore(file);
            event.target.value = "";
          }}
        />
        {canDownload && (
          <button type="button" onClick={downloadSite} disabled={offline?.startsWith("Téléchargement")} className={button}>
            <WifiOff className="w-4 h-4" /> Télécharger le site
          </button>
        )}
      </div>
      {message && (
        <p role="status" className={`text-sm font-semibold ${message.error ? "text-red-600" : "text-emerald-700"}`}>
          {message.text}
        </p>
      )}
      {offline && (
        <p role="status" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          {offline}
        </p>
      )}
    </section>
  );
}
