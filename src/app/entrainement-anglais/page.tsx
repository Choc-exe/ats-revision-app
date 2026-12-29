"use client";

import React, { useEffect, useState } from "react";
import type { FlashcardItem, QcmBankItem } from "@/types/pedagogy";
import type { SessionBlock } from "@/lib/agent";
import { buildPointSession, LANGUAGE_POINTS, partLabel, partOfQuestion, pointLabel, type EnglishData } from "@/lib/english";
import EnglishSetup from "@/components/english/EnglishSetup";
import SessionRun, { type SessionSummary } from "@/components/agent/SessionRun";
import SessionResult from "@/components/agent/SessionResult";

type Step =
  | { name: "setup" }
  /** « points » : séance sur quelques points de langue, demandée par l'adresse de la page. */
  | { name: "run"; blocks: SessionBlock[]; points?: string[] }
  | { name: "result"; summary: SessionSummary; points?: string[] };

/** Tout l'anglais au même endroit : les trois chapitres, les questions et les articles du format concours. */
export default function EnglishPage() {
  const [data, setData] = useState<EnglishData | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>({ name: "setup" });

  useEffect(() => {
    Promise.all(["/api/cartes", "/api/questions", "/api/anglais"].map((url) => fetch(url).then((r) => r.json())))
      .then(([cards, questions, exam]: [FlashcardItem[], QcmBankItem[], QcmBankItem[]]) => {
        // Les deux listes ont des questions en commun : on n'en garde qu'une de chaque.
        const all = [...questions.filter((item) => item.subjectId === "anglais"), ...exam];
        const bank = [...new Map(all.map((item) => [item.question.id, item])).values()];
        setData({ cards: cards.filter((card) => card.subjectId === "anglais"), bank });
        const wanted = new URLSearchParams(window.location.search).get("points")?.split(",") ?? [];
        const points = wanted.filter((point) => point in LANGUAGE_POINTS);
        if (points.length > 0) setStep({ name: "run", blocks: buildPointSession(bank, points), points });
      })
      .catch(() => setFailed(true));
  }, []);

  const go = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="page-narrow space-y-5">
      {step.name === "setup" && (
        <header>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Travailler l&apos;anglais</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tous les chapitres mélangés. D&apos;abord ce que tu n&apos;as jamais vu, puis tes erreurs, puis le reste.
          </p>
        </header>
      )}
      {failed ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">Impossible de charger les questions. Vérifie ta connexion.</p>
      ) : !data ? (
        <p className="text-sm text-slate-500">Chargement…</p>
      ) : step.name === "setup" ? (
        <EnglishSetup data={data} onStart={(blocks) => go({ name: "run", blocks })} />
      ) : step.name === "run" ? (
        <SessionRun
          blocks={step.blocks}
          practice
          groupOf={(item) => (step.points ? pointLabel(item.question.point) : partLabel(partOfQuestion(item)))}
          onEnd={(summary) => go({ name: "result", summary, points: step.points })}
        />
      ) : (
        <SessionResult summary={step.summary} onRestart={() => go({ name: "setup" })} groupTitle={step.points ? "Par point de langue" : "Par partie"} />
      )}
    </div>
  );
}
