"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { FlashcardItem, QcmBankItem } from "@/types/pedagogy";
import type { SessionBlock } from "@/lib/agent";
import { partLabel, partOfQuestion, type EnglishData } from "@/lib/english";
import { getEnglishSeen, getMistakesBook, getSrsRecords, markEnglishSeen } from "@/lib/srs-storage";
import EnglishSetup from "@/components/english/EnglishSetup";
import SessionRun, { type SessionSummary } from "@/components/agent/SessionRun";
import SessionResult from "@/components/agent/SessionResult";

type Step =
  | { name: "setup" }
  | { name: "run"; blocks: SessionBlock[] }
  | { name: "result"; summary: SessionSummary };

/** Tout l'anglais au même endroit : les trois chapitres, les questions et les articles du format concours. */
export default function EnglishPage() {
  const [content, setContent] = useState<{ cards: FlashcardItem[]; bank: QcmBankItem[] } | null>(null);
  const [data, setData] = useState<EnglishData | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>({ name: "setup" });

  useEffect(() => {
    Promise.all(["/api/cartes", "/api/questions", "/api/anglais"].map((url) => fetch(url).then((r) => r.json())))
      .then(([cards, questions, exam]: [FlashcardItem[], QcmBankItem[], QcmBankItem[]]) => {
        // Les deux listes ont des questions en commun : on n'en garde qu'une de chaque.
        const all = [...questions.filter((item) => item.subjectId === "anglais"), ...exam];
        setContent({
          cards: cards.filter((card) => card.subjectId === "anglais"),
          bank: [...new Map(all.map((item) => [item.question.id, item])).values()],
        });
      })
      .catch(() => setFailed(true));
  }, []);

  /** Relit la progression : elle change pendant la séance. */
  const refresh = useCallback(() => {
    if (content) setData({ ...content, records: getSrsRecords(), mistakes: getMistakesBook(), seen: getEnglishSeen() });
  }, [content]);
  useEffect(refresh, [refresh]);

  const go = (next: Step) => {
    if (next.name !== "run") refresh();
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5">
      {step.name === "setup" && (
        <header>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Travailler l&apos;anglais</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tous les chapitres mélangés. Les questions jamais vues passent en premier, avec quelques-unes de tes erreurs.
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
          groupOf={(item) => partLabel(partOfQuestion(item))}
          onAnswer={markEnglishSeen}
          onEnd={(summary) => go({ name: "result", summary })}
        />
      ) : (
        <SessionResult summary={step.summary} onRestart={() => go({ name: "setup" })} />
      )}
    </div>
  );
}
