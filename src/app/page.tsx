import React from "react";
import Link from "next/link";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { CONCOURS } from "@/lib/concours";
import { getContentCounts } from "@/lib/content-loader";
import { KHOLLES } from "@/lib/kholles";
import Dashboard from "@/components/home/Dashboard";
import SubjectList from "@/components/home/SubjectList";
import { Activity, FileDown, Landmark, PenLine, Presentation, Timer, Waves } from "lucide-react";

const TOOLS = [
  { href: "/devoirs", title: "Devoirs surveillés", text: "Un DS noté sur 20 par chapitre, avec chrono", Icon: PenLine },
  { href: "/annales", title: "Annales", text: "Sujets et rapports de jury officiels", Icon: Landmark },
  { href: "/kholle", title: "Khôlles", text: "Tire un sujet d'oral, avec chronomètre", Icon: Presentation },
  { href: "/examen", title: "Test chronométré", text: "QCM par thème ou anglais format concours", Icon: Timer },
  { href: "/formulaires", title: "Formulaires", text: "Une page A4 par matière, à imprimer", Icon: FileDown },
  { href: "/simulateur-bode", title: "Bode", text: "Diagrammes et réponse indicielle", Icon: Activity },
  { href: "/simulateur-fourier", title: "Fourier et Newton", text: "Harmoniques et recherche de zéro", Icon: Waves },
];

export default function HomePage() {
  const counts = getContentCounts();
  const chapterCount = ATS_CURRICULUM.reduce((sum, subject) => sum + subject.chapters.length, 0);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Révisions prépa ATS
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Programme 2025 : {chapterCount} chapitres, {counts.qcm} QCM, {counts.cards} cartes, {counts.ds} devoirs et{" "}
          {KHOLLES.length} khôlles corrigés.
        </p>
      </header>

      <Dashboard chapters={counts.chapters} />

      <section aria-label="Outils" className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {TOOLS.map(({ href, title, text, Icon }) => (
          <Link
            key={href}
            href={href}
            className="first:col-span-2 lg:first:col-span-3 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-sky-400 p-4 transition-colors"
          >
            <Icon className="w-5 h-5 shrink-0 text-blue-600 dark:text-sky-400" />
            <span className="min-w-0">
              <span className="block text-sm font-bold text-slate-900 dark:text-white">{title}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-400">{text}</span>
            </span>
          </Link>
        ))}
      </section>

      <SubjectList chapters={counts.chapters} />

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Durées, coefficients et dates :{" "}
        <a href={CONCOURS.notice} target="_blank" rel="noreferrer" className="underline hover:text-blue-600">
          notice officielle {CONCOURS.session}
        </a>
        .
      </p>
    </div>
  );
}
