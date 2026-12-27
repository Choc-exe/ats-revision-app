import React from "react";
import Link from "next/link";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { NOTICE } from "@/lib/concours";
import { getContentCounts } from "@/lib/content-loader";
import { KHOLLES } from "@/lib/kholles";
import Dashboard from "@/components/home/Dashboard";
import ProfileCard from "@/components/home/ProfileCard";
import SubjectList from "@/components/home/SubjectList";
import {
  Activity,
  FileDown,
  Landmark,
  Layers,
  PenLine,
  Presentation,
  Timer,
  Waves,
} from "lucide-react";

const TOOLS = [
  {
    href: "/devoirs",
    title: "Devoirs surveillés",
    text: "Sujets notés sur 20 avec chrono",
    Icon: PenLine,
    iconBox: "bg-blue-50 text-blue-600 dark:bg-sky-950/70 dark:text-sky-400",
  },
  {
    href: "/annales",
    title: "Annales",
    text: "Sujets et rapports officiels",
    Icon: Landmark,
    iconBox: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400",
  },
  {
    href: "/kholle",
    title: "Khôlles",
    text: "Oral 20 min + correction guidée",
    Icon: Presentation,
    iconBox: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400",
  },
  {
    href: "/examen",
    title: "Test chronométré",
    text: "QCM ciblés & format concours",
    Icon: Timer,
    iconBox: "bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400",
  },
  {
    href: "/formulaires",
    title: "Formulaires A4",
    text: "Fiches prêtes à imprimer",
    Icon: FileDown,
    iconBox: "bg-purple-50 text-purple-600 dark:bg-purple-950/70 dark:text-purple-400",
  },
  {
    href: "/simulateur-bode",
    title: "Simulateur Bode",
    text: "Bode & réponse indicielle",
    Icon: Activity,
    iconBox: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/70 dark:text-cyan-400",
  },
  {
    href: "/simulateur-fourier",
    title: "Fourier & Newton",
    text: "Harmoniques et zéros",
    Icon: Waves,
    iconBox: "bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400",
  },
  {
    href: "/cartes-du-jour",
    title: "Cartes du jour",
    text: "Flashcards dues & erreurs",
    Icon: Layers,
    iconBox: "bg-red-50 text-red-600 dark:bg-red-950/70 dark:text-red-400",
  },
];

export default function HomePage() {
  const counts = getContentCounts();
  const chapterCount = ATS_CURRICULUM.reduce(
    (sum, subject) => sum + subject.chapters.length,
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7">
      <ProfileCard onlyIfMissing />

      <Dashboard
        chapters={counts.chapters}
        totals={{
          chapterCount,
          qcm: counts.qcm,
          cards: counts.cards,
          ds: counts.ds,
          kholles: KHOLLES.length,
        }}
      />

      <section aria-label="Outils" className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Outils &amp; simulateurs
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {TOOLS.map(({ href, title, text, Icon, iconBox }) => (
            <Link
              key={href}
              href={href}
              className="group min-w-0 flex items-center gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 p-4 shadow-xs transition-all"
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBox}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-sky-400 truncate">
                  {title}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {text}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <SubjectList chapters={counts.chapters} />

      <footer className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>Site d&apos;entraide non officiel, pour la prépa ATS ingénierie industrielle. En cas de doute, vérifie avec ton cours.</span>
        <span>
          Durées, coefficients et dates :{" "}
          <a
            href={NOTICE.url}
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-blue-600 dark:hover:text-sky-400"
          >
            notice officielle {NOTICE.year}
          </a>
          {" · "}
          <Link href="/mentions-legales" className="underline hover:text-blue-600 dark:hover:text-sky-400">
            Mentions légales et confidentialité
          </Link>
        </span>
      </footer>
    </div>
  );
}
