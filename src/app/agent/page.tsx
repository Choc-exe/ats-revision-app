"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { FlashcardItem, QcmBankItem } from "@/types/pedagogy";
import type { AgentData, SessionBlock } from "@/lib/agent";
import type { ProgramMode } from "@/lib/agent-choice";
import {
  getChapterResults,
  getDsRecords,
  getLaterChapters,
  getMistakesBook,
  getSrsRecords,
  PROGRESS_MERGED,
} from "@/lib/srs-storage";
import { getProfile, onProfileChange } from "@/lib/profile";
import SessionSetup from "@/components/agent/SessionSetup";
import SessionRun, { type SessionSummary } from "@/components/agent/SessionRun";
import SessionResult from "@/components/agent/SessionResult";

type Step =
  | { name: "setup" }
  | { name: "run"; mode: ProgramMode; blocks: SessionBlock[] }
  | { name: "result"; summary: SessionSummary };

/** Agent de révision : il choisit le travail, fait passer la séance et retient les résultats. */
export default function AgentPage() {
  const [content, setContent] = useState<{ cards: FlashcardItem[]; bank: QcmBankItem[] } | null>(null);
  const [data, setData] = useState<AgentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>({ name: "setup" });

  useEffect(() => {
    Promise.all(["/api/cartes", "/api/questions"].map((url) => fetch(url).then((response) => response.json())))
      .then(([cards, bank]) => setContent({ cards, bank }))
      .catch(() => setFailed(true));
  }, []);

  /** Relit la progression : elle change pendant la séance. */
  const refresh = useCallback(() => {
    if (!content) return;
    setData({
      ...content,
      records: getSrsRecords(),
      mistakes: getMistakesBook(),
      results: getChapterResults(),
      ds: getDsRecords(),
      later: getLaterChapters(),
      profile: getProfile(),
    });
  }, [content]);
  useEffect(refresh, [refresh]);
  // Un nouveau profil change aussitôt la séance proposée.
  useEffect(() => onProfileChange(refresh), [refresh]);
  // De même quand la progression d'un autre appareil arrive.
  useEffect(() => {
    window.addEventListener(PROGRESS_MERGED, refresh);
    return () => window.removeEventListener(PROGRESS_MERGED, refresh);
  }, [refresh]);

  const go = (next: Step) => {
    if (next.name !== "run") refresh();
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="page-narrow space-y-5">
      {step.name === "setup" && (
        <header>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Ta séance du jour</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Choisis quoi travailler et combien de temps.</p>
        </header>
      )}
      {failed ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">Impossible de charger les questions. Vérifie ta connexion.</p>
      ) : !data ? (
        <p className="text-sm text-slate-500">Chargement…</p>
      ) : step.name === "setup" ? (
        <SessionSetup data={data} onStart={(mode, blocks) => go({ name: "run", mode, blocks })} />
      ) : step.name === "run" ? (
        <SessionRun
          blocks={step.blocks}
          chosen={step.mode === "chapters"}
          onEnd={(summary) => go({ name: "result", summary })}
        />
      ) : (
        <SessionResult summary={step.summary} onRestart={() => go({ name: "setup" })} />
      )}
    </div>
  );
}
