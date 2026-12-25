"use client";

import React, { useEffect, useState } from "react";
import type { FlashcardItem } from "@/types/pedagogy";
import { getSrsRecords } from "@/lib/srs-storage";
import FlashcardDeck from "@/components/modules/FlashcardDeck";

/** Toutes les cartes déjà commencées et arrivées à échéance, toutes matières mélangées. */
export default function DueCardsPage() {
  const [cards, setCards] = useState<FlashcardItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/cartes")
      .then((response) => response.json())
      .then((all: FlashcardItem[]) => {
        const records = getSrsRecords();
        setCards(all.filter((card) => records[card.id]));
      })
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      <header className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Cartes du jour</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Les cartes que tu as déjà commencées, toutes matières mélangées.
        </p>
      </header>
      {failed ? (
        <p className="text-center text-sm text-slate-600">Impossible de charger les cartes. Vérifie ta connexion.</p>
      ) : cards === null ? (
        <p className="text-center text-sm text-slate-500">Chargement…</p>
      ) : cards.length === 0 ? (
        <p className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Tu n&apos;as pas encore commencé de cartes. Ouvre l&apos;onglet « Cartes » d&apos;un chapitre : elles
          reviendront ici au bon moment.
        </p>
      ) : (
        <FlashcardDeck cards={cards} startWithDue />
      )}
    </div>
  );
}
