"use client";

import React, { useState } from "react";
import Link from "next/link";
import { getChapterById, getSubjectById } from "@/lib/curriculum";
import { SESSIONS } from "@/lib/concours";
import { BACKGROUNDS, getBackground, saveProfile, type BackgroundId } from "@/lib/profile";
import { useAccount } from "./useAccount";
import { useProfile } from "./useProfile";

function ChapterLinks({ keys, tab }: { keys: string[]; tab: "cours" | "qcm" }) {
  return (
    <>
      {keys.map((key, index) => {
        const [subjectId, chapterId] = key.split("/");
        const chapter = getChapterById(subjectId, chapterId);
        return (
          <React.Fragment key={key}>
            {index > 0 && ", "}
            <Link href={`/${key}/${tab}`} className="font-semibold text-blue-700 dark:text-sky-300 hover:underline">
              {getSubjectById(subjectId)?.shortTitle} {chapter?.number}
            </Link>
          </React.Fragment>
        );
      })}
    </>
  );
}

/**
 * Choix de la session et du diplôme.
 * Sur l'accueil (« onlyIfMissing »), la carte disparaît une fois le profil rempli et validé.
 */
export default function ProfileCard({ onlyIfMissing = false }: { onlyIfMissing?: boolean }) {
  const { ready, profile, session } = useProfile();
  const { account } = useAccount();
  const [editing, setEditing] = useState(false);
  const background = getBackground(profile);
  const complete = profile.session === session.year && Boolean(background);

  if (!ready || (onlyIfMissing && complete && !editing)) return null;

  const box = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6";
  const chip = (active: boolean) =>
    `text-left px-3.5 py-2.5 rounded-xl text-sm border transition-colors cursor-pointer ${
      active
        ? "bg-blue-600 border-blue-600 text-white"
        : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:border-blue-500"
    }`;

  if (complete && !editing) {
    return (
      <section id="profil" aria-label="Ton profil" className={`${box} space-y-2 text-sm text-slate-700 dark:text-slate-300`}>
        <div className="flex items-start justify-between gap-3">
          <p className="font-bold text-slate-900 dark:text-white">
            Concours {session.year}, {background!.label.toLowerCase()}
          </p>
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-xs font-semibold text-blue-700 dark:text-sky-300 hover:underline cursor-pointer">
            Modifier
          </button>
        </div>
        <p>
          Commence par : <ChapterLinks keys={background!.first} tab="cours" />.
        </p>
        {background!.familiar.length > 0 && (
          <p>
            Sans doute plus familiers, à vérifier avec le QCM : <ChapterLinks keys={background!.familiar} tab="qcm" />.
          </p>
        )}
      </section>
    );
  }

  const chooseSession = (year: number) => {
    setEditing(true);
    saveProfile({ ...profile, session: year });
  };
  const chooseBackground = (id: BackgroundId) => {
    setEditing(true);
    saveProfile({ ...profile, background: id });
  };

  return (
    <section id="profil" aria-label="Ton profil" className={`${box} space-y-4`}>
      <div>
        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Adapte le site à ta situation</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Le compte à rebours et les séances de l&apos;agent en dépendent.{" "}
          {account ? "Ton choix est enregistré avec ton compte." : "Rien ne quitte ton navigateur."}
        </p>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quand passes-tu le concours ?</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SESSIONS.filter((item) => new Date(item.end).getTime() > Date.now()).map((item) => {
            const started = new Date(item.schoolStart).getTime() <= Date.now();
            return (
              <button key={item.year} type="button" aria-pressed={profile.session === item.year} onClick={() => chooseSession(item.year)} className={chip(profile.session === item.year)}>
                <span className="block font-bold">En {item.year}</span>
                <span className="block text-xs opacity-90">
                  {started ? "Je suis en ATS cette année" : `J'entre en ATS le ${item.schoolStartLabel}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quel est ton diplôme ?</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {BACKGROUNDS.map((item) => (
            <button key={item.id} type="button" aria-pressed={profile.background === item.id} onClick={() => chooseBackground(item.id)} className={chip(profile.background === item.id)}>
              <span className="block font-bold">{item.label}</span>
              <span className="block text-xs opacity-90">{item.examples}</span>
            </button>
          ))}
        </div>
      </div>
      {complete && (
        <button type="button" onClick={() => setEditing(false)} className="px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
          Valider
        </button>
      )}
    </section>
  );
}
