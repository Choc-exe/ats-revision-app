"use client";

import Link from "next/link";
import { Cloud, CloudOff, UserRound } from "lucide-react";
import { useAccount } from "@/components/home/useAccount";

/** Bas de la barre latérale : « Invité, se connecter » ou le compte ouvert et son état. */
export default function AccountLink({ compact }: { compact?: boolean }) {
  const { account } = useAccount();
  const Icon = !account ? UserRound : account.error ? CloudOff : Cloud;
  const label = !account ? "Se connecter" : account.name;
  const state = !account ? "Invité" : account.error ? "Non synchronisé" : account.pending ? "Envoi…" : "Synchronisé";
  if (compact) {
    return (
      <Link
        href="/compte"
        title={`${label} (${state})`}
        aria-label={`Compte : ${label}, ${state}`}
        className="p-2 rounded-lg text-blue-600 dark:text-sky-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
      >
        <Icon className="w-4 h-4" />
      </Link>
    );
  }
  return (
    <Link
      href="/compte"
      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500"
    >
      <Icon className={`w-4 h-4 shrink-0 ${account?.error ? "text-amber-600" : "text-blue-600 dark:text-sky-400"}`} />
      <span className={`truncate ${account ? "capitalize" : ""}`}>{label}</span>
      <span className="ml-auto shrink-0 text-[0.6875rem] font-medium text-slate-500 dark:text-slate-400">{state}</span>
    </Link>
  );
}
