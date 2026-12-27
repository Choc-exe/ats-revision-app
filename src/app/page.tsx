import React from "react";
import Link from "next/link";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { NOTICE } from "@/lib/concours";
import { getContentCounts } from "@/lib/content-loader";
import { SCHOOLS } from "@/lib/ecoles";
import { KHOLLES } from "@/lib/kholles";
import Dashboard from "@/components/home/Dashboard";
import ProfileCard from "@/components/home/ProfileCard";
import SubjectList from "@/components/home/SubjectList";
import {
  Activity,
  FileDown,
  GraduationCap,
  Landmark,
  Layers,
  PenLine,
  Presentation,
  Waves,
} from "lucide-react";

const TOOLS = [
  {
    href: "/devoirs",
    title: "Devoirs surveillés",
    text: "Notés sur 20, avec chrono",
    Icon: PenLine,
  },
  {
    href: "/annales",
    title: "Annales",
    text: "Sujets et rapports officiels",
    Icon: Landmark,
  },
  {
    href: "/kholle",
    title: "Khôlles",
    text: "Sujets d'oral corrigés",
    Icon: Presentation,
  },
  {
    href: "/orientation",
    title: "Après la prépa",
    text: `${SCHOOLS.length} écoles, un test pour choisir`,
    Icon: GraduationCap,
  },
  {
    href: "/formulaires",
    title: "Formulaires A4",
    text: "Fiches prêtes à imprimer",
    Icon: FileDown,
  },
  {
    href: "/simulateur-bode",
    title: "Simulateur de Bode",
    text: "Et réponse à un échelon",
    Icon: Activity,
  },
  {
    href: "/simulateur-fourier",
    title: "Fourier et Newton",
    text: "Harmoniques et zéros",
    Icon: Waves,
  },
  {
    href: "/cartes-du-jour",
    title: "Cartes du jour",
    text: "Et tes erreurs de QCM",
    Icon: Layers,
  },
];

export default function HomePage() {
  const counts = getContentCounts();
  const chapterCount = ATS_CURRICULUM.reduce(
    (sum, subject) => sum + subject.chapters.length,
    0
  );

  return (
    <div className="page-wide space-y-7">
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
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Outils</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {TOOLS.map(({ href, title, text, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group min-w-0 flex items-center gap-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 px-3.5 py-3"
            >
              <Icon className="w-5 h-5 shrink-0 text-blue-600 dark:text-sky-400" />
              <span className="min-w-0">
                <span className="block text-sm font-bold leading-snug text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-sky-300">
                  {title}
                </span>
                <span className="hidden sm:block text-xs text-slate-600 dark:text-slate-400">{text}</span>
              </span>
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
