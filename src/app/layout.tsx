import type { Metadata, Viewport } from "next";
import "./globals.css";
import "katex/dist/katex.min.css"; // Indispensable pour le rendu mathématique KaTeX
import Sidebar from "@/components/layout/Sidebar";
import OfflineSupport from "@/components/layout/OfflineSupport";
import AccountSync from "@/components/layout/AccountSync";
import { accountsEnabled } from "@/lib/comptes";
import { inter } from "./font";

export const metadata: Metadata = {
  title: { default: "Prépa ATS – Révisions", template: "%s | Prépa ATS" },
  description:
    "Cours, fiches, cartes, QCM, exercices et devoirs corrigés pour la prépa ATS ingénierie industrielle, programme 2025.",
  appleWebApp: { capable: true, title: "Prépa ATS", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f19" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("ats-theme");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;if(t==="dark"||(!t&&d)){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const accounts = accountsEnabled();
  return (
    <html lang="fr" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 antialiased min-h-screen">
        <Sidebar accounts={accounts} />
        {/* 0px de marge à gauche sur mobile/tablette + 56px en haut pour la barre mobile ; 288px à gauche sur Desktop (lg:) */}
        <main className="lg:pl-72 pt-14 lg:pt-0 min-h-screen min-w-0">
          {children}
        </main>
        <OfflineSupport />
        {accounts && <AccountSync />}
      </body>
    </html>
  );
}
