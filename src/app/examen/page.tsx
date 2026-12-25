"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { QcmBankItem } from "@/types/pedagogy";
import { prepareQuestion } from "@/lib/qcm";
import { recordQcmMistake, recordQcmSuccess } from "@/lib/srs-storage";
import { useCountdown } from "@/components/modules/useCountdown";
import ExamSetup from "@/components/exam/ExamSetup";
import ExamRun from "@/components/exam/ExamRun";
import ExamResult, { statusOf } from "@/components/exam/ExamResult";
import { loadExam, saveExam, type Exam, type ExamItem, type ExamSettings } from "@/components/exam/types";

export default function ExamPage() {
  const [bank, setBank] = useState<QcmBankItem[] | null>(null);
  const [englishBank, setEnglishBank] = useState<QcmBankItem[]>([]);
  const [failed, setFailed] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [paused, setPaused] = useState<Exam | null>(null);
  const latest = useRef<Exam | null>(null);
  latest.current = exam;

  useEffect(() => {
    setPaused(loadExam());
    Promise.all([fetch("/api/questions"), fetch("/api/anglais")])
      .then((responses) => Promise.all(responses.map((response) => response.json())))
      .then(([questions, english]) => {
        setBank(questions);
        setEnglishBank(english);
      })
      .catch(() => setFailed(true));
  }, []);

  /** Seules les vraies erreurs vont au carnet : une question laissée vide n'en est pas une. */
  const finish = useCallback(() => {
    const current = latest.current;
    if (!current || current.finishedAt !== null) return;
    for (const item of current.items) {
      const status = statusOf(current, item);
      if (status === "right") recordQcmSuccess(item.question.id);
      if (status === "wrong") recordQcmMistake({ ...item, question: item.question.source });
    }
    const done = { ...current, finishedAt: Date.now() };
    saveExam(null);
    setExam(done);
    window.scrollTo({ top: 0 });
  }, []);
  const countdown = useCountdown(finish);

  const update = useCallback((next: Exam) => {
    setExam(next);
    saveExam(next);
  }, []);

  const launch = (items: ExamItem[], settings: ExamSettings) => {
    const now = Date.now();
    update({
      items,
      settings,
      answers: {},
      flagged: [],
      index: 0,
      startedAt: now,
      endsAt: settings.minutes > 0 ? now + settings.minutes * 60_000 : null,
      finishedAt: null,
    });
    if (settings.minutes > 0) countdown.start(settings.minutes * 60);
    window.scrollTo({ top: 0 });
  };

  const resume = () => {
    if (!paused) return;
    setExam(paused);
    latest.current = paused;
    setPaused(null);
    if (paused.endsAt !== null) countdown.start(Math.max(1, Math.round((paused.endsAt - Date.now()) / 1000)));
  };

  const running = exam !== null && exam.finishedAt === null;
  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5">
      <header className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {exam ? exam.settings.label : "Test chronométré"}
        </h1>
        {!exam && (
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Des QCM pour contrôler tes connaissances. Pour t&apos;entraîner au format des écrits, fais les devoirs et les
            annales.
          </p>
        )}
      </header>

      {exam ? (
        running ? (
          <ExamRun
            exam={exam}
            remaining={exam.endsAt === null ? null : countdown.remaining}
            onChange={update}
            onFinish={() => {
              countdown.stop();
              finish();
            }}
          />
        ) : (
          <ExamResult
            exam={exam}
            onRetry={() =>
              launch(
                exam.items.map((item) => ({ ...item, question: prepareQuestion(item.question.source) })),
                exam.settings
              )
            }
            onNew={() => setExam(null)}
          />
        )
      ) : failed ? (
        <p className="text-center text-sm text-slate-600">Impossible de charger les questions. Vérifie ta connexion.</p>
      ) : bank === null ? (
        <p className="text-center text-sm text-slate-500">Chargement…</p>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {paused && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-amber-900">
                Un test est en cours ({Object.keys(paused.answers).length} réponse
                {Object.keys(paused.answers).length > 1 ? "s" : ""} sur {paused.items.length}).
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={resume} className="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white cursor-pointer">
                  Reprendre
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveExam(null);
                    setPaused(null);
                  }}
                  className="px-4 py-2 rounded-xl text-sm font-bold border border-slate-300 bg-white dark:bg-slate-900 text-slate-800 cursor-pointer"
                >
                  Abandonner
                </button>
              </div>
            </div>
          )}
          <ExamSetup bank={bank} englishBank={englishBank} onStart={launch} />
        </div>
      )}
    </div>
  );
}
