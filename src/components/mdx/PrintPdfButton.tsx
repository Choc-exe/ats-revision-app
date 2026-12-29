"use client";

import React, { useEffect } from "react";
import { Printer } from "lucide-react";

interface PrintPdfButtonProps {
  label?: string;
  /** Rappel imprimé en haut des pages suivantes : matière et chapitre. */
  running?: string;
}

/** Les schémas plus bas dans la page et les polices des formules ne sont pas encore chargés : on les attend, trois secondes au plus. */
async function loadFigures() {
  const images = [...document.querySelectorAll<HTMLImageElement>(".print-article img")];
  images.forEach((image) => {
    image.loading = "eager";
  });
  await Promise.race([
    Promise.allSettled([document.fonts.ready, ...images.map((image) => image.decode())]),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
}

export default function PrintPdfButton({
  label = "Imprimer / Exporter en PDF (A4)",
  running,
}: PrintPdfButtonProps) {
  // Lu par « @page » dans globals.css. JSON.stringify ajoute les guillemets attendus par « content ».
  useEffect(() => {
    if (!running) return;
    const { style } = document.documentElement;
    style.setProperty("--print-running", JSON.stringify(running));
    return () => {
      style.removeProperty("--print-running");
    };
  }, [running]);

  // Sécurité supplémentaire : intercepte aussi le raccourci clavier Ctrl+P / Cmd+P
  useEffect(() => {
    let wasDark = false;

    const handleBeforePrint = () => {
      if (document.documentElement.classList.contains("dark")) {
        wasDark = true;
        document.documentElement.classList.remove("dark");
      }
    };

    const handleAfterPrint = () => {
      if (wasDark) {
        document.documentElement.classList.add("dark");
        wasDark = false;
      }
    };

    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  const handlePrint = async () => {
    await loadFigures();
    const htmlEl = document.documentElement;
    const isCurrentlyDark = htmlEl.classList.contains("dark");

    // On retire temporairement .dark pour garantir un rendu 100% clair et net
    if (isCurrentlyDark) {
      htmlEl.classList.remove("dark");
    }

    setTimeout(() => {
      window.print();
      if (isCurrentlyDark) {
        htmlEl.classList.add("dark");
      }
    }, 80);
  };

  return (
    <button
      onClick={handlePrint}
      className="no-print inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:border-blue-500 hover:text-blue-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
      title="Générer un polycopié PDF A4 vectoriel propre"
    >
      <Printer className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}