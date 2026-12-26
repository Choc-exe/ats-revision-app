import type { Metadata } from "next";
import { accountsEnabled } from "@/lib/comptes";
import AccountPanel from "@/components/modules/AccountPanel";

export const metadata: Metadata = { title: "Compte" };

export default function AccountPage() {
  return (
    <div className="max-w-xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Compte</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Un compte garde la même progression sur ton ordinateur et ton téléphone.
        </p>
      </header>
      {accountsEnabled() ? (
        <AccountPanel />
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Les comptes ne sont pas activés. Tout le site marche en invité : ta progression reste dans ce navigateur.
        </p>
      )}
    </div>
  );
}
