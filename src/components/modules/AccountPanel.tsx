"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogIn, LogOut, MonitorSmartphone, RefreshCw, Trash2 } from "lucide-react";
import { useAccount } from "@/components/home/useAccount";
import { deleteOnline, logIn, logOut, syncNow, type Account } from "@/lib/sync";
import { hasProgress } from "@/lib/srs-storage";

const box = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4";
const field =
  "w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-base text-slate-900 dark:text-white";
const primary =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer";
const secondary =
  "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-blue-500 disabled:opacity-50 cursor-pointer";

function DataLink() {
  return (
    <Link href="/mentions-legales#donnees" className="font-semibold text-blue-700 dark:text-sky-300 hover:underline">
      Ce que le site enregistre
    </Link>
  );
}

export default function AccountPanel() {
  const { ready, account } = useAccount();
  const [again, setAgain] = useState(false);
  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;
  if (!account || again) return <LoginForm account={account} onDone={() => setAgain(false)} />;
  return <OpenAccount account={account} onAgain={() => setAgain(true)} />;
}

function LoginForm({ account, onDone }: { account: Account | null; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [guest, setGuest] = useState(false);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setGuest(!account && hasProgress()), [account]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await logIn(name, password, keep);
      onDone();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className={box}>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold text-slate-900 dark:text-white">Identifiant</span>
          <input
            className={field}
            value={name}
            onChange={(event) => setName(event.target.value)}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold text-slate-900 dark:text-white">Mot de passe</span>
          <span className="relative block">
            <input
              className={`${field} pr-12`}
              type={visible ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              name="password"
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Cacher le mot de passe" : "Afficher le mot de passe"}
              className="absolute inset-y-0 right-0 px-3.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </span>
        </label>
        {guest && (
          <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={keep} onChange={(event) => setKeep(event.target.checked)} className="mt-0.5 w-4 h-4" />
            <span>
              Ajouter à mon compte la progression déjà faite sur cet appareil. Décoche si elle est à quelqu&apos;un
              d&apos;autre : elle sera mise de côté et reviendra à la déconnexion.
            </span>
          </label>
        )}
        <button type="submit" disabled={busy} className={primary}>
          <LogIn className="w-4 h-4" /> {busy ? "Connexion…" : "Se connecter"}
        </button>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </form>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Pas de compte ? Rien ne change pour toi : tout le site marche en invité et ta progression reste dans ce
        navigateur. Les comptes sont créés par la personne qui gère le site. <DataLink />
      </p>
    </>
  );
}

function OpenAccount({ account, onAgain }: { account: Account; onAgain: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setBusy(false);
  };
  const date = account.syncedAt
    ? new Date(account.syncedAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })
    : null;
  const expired = account.error?.startsWith("Reconnecte-toi");

  return (
    <>
      <section className={box}>
        <div>
          <h2 className="text-lg font-extrabold capitalize text-slate-900 dark:text-white">{account.name}</h2>
          <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
            {account.pending ? "Des changements attendent d'être envoyés." : "Tout est à jour."}
            {date && ` Dernière synchronisation : ${date}.`}
          </p>
        </div>
        {(error ?? account.error) && (
          <p role="alert" className="text-sm font-semibold text-amber-700 dark:text-amber-400">
            {error ?? account.error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {expired ? (
            <button type="button" onClick={onAgain} className={primary}>
              <LogIn className="w-4 h-4" /> Me reconnecter
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => run(syncNow)} className={primary}>
              <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} /> Synchroniser
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => run(() => logOut())} className={secondary}>
            <LogOut className="w-4 h-4" /> Me déconnecter
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Déconnecter tous tes appareils ? Ta progression reste sur ton compte. Il faudra te reconnecter partout.")) {
                run(() => logOut(true));
              }
            }}
            className={secondary}
          >
            <MonitorSmartphone className="w-4 h-4" /> Déconnecter tous mes appareils
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          La synchronisation est automatique : à l&apos;ouverture du site et quelques secondes après chaque réponse. Sans
          connexion, tu continues à travailler et l&apos;envoi se fait plus tard. En te déconnectant, tu effaces ta
          progression de cet appareil, pas de ton compte.
        </p>
      </section>
      <section className={box}>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Mes données en ligne</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Le compte contient ton identifiant, tes cartes, tes erreurs, tes notes, tes séances et ton profil. Il est vidé
          un an après ta dernière connexion. <DataLink />
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm("Effacer ta progression en ligne ? Chaque appareil garde sa copie et repasse en invité.")) {
              run(deleteOnline);
            }
          }}
          className={secondary}
        >
          <Trash2 className="w-4 h-4" /> Effacer mes données en ligne
        </button>
      </section>
    </>
  );
}
