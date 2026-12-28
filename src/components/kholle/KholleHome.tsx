"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useProgress } from "@/components/home/useProgress";
import { NOTICE } from "@/lib/concours";
import { readKholle, saveKholle, type KholleChoice, type RunState } from "@/lib/kholle-choice";
import { drawOral, oralWith, ORALS, replaceExercise, type OralExercise, type OralSummary } from "@/lib/kholles";
import type { SubjectId } from "@/types/pedagogy";
import DocumentChoice from "./DocumentChoice";
import KholleRun from "./KholleRun";
import KholleSetup from "./KholleSetup";

interface OpenOral {
  /** Change à chaque ouverture : l'oral repart de zéro. */
  key: number;
  ids: string[];
  drawn: boolean;
  /** En anglais, l'élève choisit encore son document. */
  choosing?: boolean;
  saved?: RunState;
}

/** « /kholle?sujet=math-suite-racine,math-tetraedre » : une planche a sa propre adresse, à partager ou à garder. */
const address = (ids: string[]) => (ids.length > 0 ? `/kholle?sujet=${ids.join(",")}` : "/kholle");

/** Suit l'adresse de la page : lien partagé, recherche, bouton « Retour ». */
function AddressWatcher({ onChange }: { onChange: (ids: string) => void }) {
  const ids = useSearchParams().get("sujet") ?? "";
  useEffect(() => onChange(ids), [ids, onChange]);
  return null;
}

export default function KholleHome({ exercises }: { exercises: OralSummary[] }) {
  const { ds, reload } = useProgress();
  const [choice, setChoice] = useState<KholleChoice>({ subject: ORALS[0].id, chapters: [] });
  const [open, setOpen] = useState<OpenOral | null>(null);
  const [bank, setBank] = useState<Partial<Record<SubjectId, OralExercise[]>>>({});
  const [failed, setFailed] = useState(false);
  const current = useRef<string>("");
  current.current = open?.ids.join() ?? "";

  const find = useCallback((ids: string[]) => ids.flatMap((id) => exercises.find((exercise) => exercise.id === id) ?? []), [exercises]);

  useEffect(() => setChoice(readKholle()), []);

  const follow = useCallback(
    (address: string) => {
      const ids = find(address.split(",").slice(0, 2)).map((exercise) => exercise.id);
      // Adresse changée par la page elle-même : la planche est déjà ouverte.
      if (ids.join() === current.current) return;
      const { run } = readKholle();
      const saved = run && run.ids.join() === ids.join() ? run.state : undefined;
      setOpen((old) => (ids.length > 0 ? { key: (old?.key ?? 0) + 1, ids, drawn: false, saved } : null));
      if (ids.length === 0) {
        setChoice(readKholle());
        reload();
      }
    },
    // « reload » relit seulement le navigateur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [find]
  );
  const watcher = (
    <Suspense>
      <AddressWatcher onChange={follow} />
    </Suspense>
  );

  const summaries = open ? find(open.ids) : [];
  const subject = summaries[0]?.subjectId ?? choice.subject;
  const opened = open !== null;
  useEffect(() => {
    if (!opened || bank[subject]) return;
    setFailed(false);
    fetch(`/api/kholles/${subject}`)
      .then((response) => response.json())
      .then((list: OralExercise[]) => setBank((current) => ({ ...current, [subject]: list })))
      .catch(() => setFailed(true));
  }, [bank, opened, subject]);

  const inSubject = exercises.filter((exercise) => exercise.subjectId === subject);
  const own = choice.chapters.filter((key) => key.startsWith(`${subject}/`));
  const pool = inSubject.filter((exercise) => own.length === 0 || own.includes(`${exercise.subjectId}/${exercise.chapterId}`));

  const change = (next: Partial<KholleChoice>) => {
    setChoice((current) => ({ ...current, ...next }));
    saveKholle(next);
  };
  const show = (ids: string[], options: { drawn?: boolean; choosing?: boolean; saved?: RunState; replace?: boolean } = {}) => {
    const { replace, drawn = false, ...rest } = options;
    current.current = ids.join();
    window.history[replace ? "replaceState" : "pushState"](null, "", address(ids));
    setOpen((current) => ({ key: (current?.key ?? 0) + 1, ids, drawn, ...rest }));
    window.scrollTo({ top: 0 });
  };
  const draw = () => {
    const ids = drawOral(subject, pool, ds).map((exercise) => exercise.id);
    // Un nouveau tirage remplace l'ancien dans l'historique : « Retour » ramène toujours au choix.
    if (ids.length > 0) show(ids, { drawn: true, choosing: subject === "anglais" && ids.length > 1, replace: opened });
  };
  const exit = () => {
    window.history.pushState(null, "", address([]));
    window.scrollTo({ top: 0 });
  };

  if (open?.choosing) {
    return (
      <div className="page-narrow">
        {watcher}
        <DocumentChoice key={open.key} documents={summaries} pool={pool} onPick={(id) => show([id], { replace: true })} onExit={exit} />
      </div>
    );
  }

  if (open) {
    const list = bank[subject];
    const chosen = open.ids.flatMap((id) => list?.find((exercise) => exercise.id === id) ?? []);
    return (
      <div className="page-narrow">
        {watcher}
        {failed ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">Impossible de charger les exercices. Vérifie ta connexion.</p>
        ) : chosen.length === 0 ? (
          <p className="text-sm text-slate-500">Chargement…</p>
        ) : (
          <KholleRun
            key={open.key}
            oral={oralWith(subject, chosen.length)}
            exercises={chosen}
            drawn={open.drawn}
            pool={pool}
            saved={open.saved}
            onExit={exit}
            onDraw={draw}
            onReplace={
              subject === "mathematiques" && open.ids.length === 2
                ? (index) => {
                    const other = replaceExercise(summaries, index, inSubject, ds);
                    if (!other) return;
                    const ids = open.ids.map((id, rank) => (rank === index ? other.id : id));
                    current.current = ids.join();
                    window.history.replaceState(null, "", address(ids));
                    setOpen({ ...open, ids });
                  }
                : undefined
            }
          />
        )}
      </div>
    );
  }

  const running = choice.run && choice.run.state.step >= 0 ? find(choice.run.ids) : [];
  return (
    <div className="page-narrow space-y-5">
      {watcher}
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Khôlles</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Un oral blanc : tu tires ta planche, tu la prépares, tu passes à voix haute, puis tu te notes. Si tu veux, ton
          navigateur écrit ce que tu dis. Durées et règles de la notice {NOTICE.year}.
        </p>
      </header>
      <KholleSetup
        choice={choice}
        onChange={change}
        pool={pool}
        records={ds}
        current={running.length > 0 ? running.map((exercise) => exercise.title).join(" et ") : undefined}
        onDraw={draw}
        onOpen={(id) => show([id])}
        onResume={() => choice.run && show(choice.run.ids, { saved: choice.run.state })}
      />
    </div>
  );
}
