import { NextResponse } from "next/server";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { getFlashcardsData, getMdxContent, getQcmData, getSections, type MdxFile } from "@/lib/content-loader";
import { createSlugger } from "@/components/mdx/heading-ids";
import { DOMAINS, SCHOOLS } from "@/lib/ecoles";
import { toPlainText } from "@/lib/plain-text";
import type { SearchEntry } from "@/types/pedagogy";

// Fabriqué une seule fois, à la construction du site.
export const dynamic = "force-static";

const FILES: { file: MdxFile; type: SearchEntry["type"]; path: string }[] = [
  { file: "course", type: "Cours", path: "cours" },
  { file: "summary", type: "Fiche", path: "synthese" },
  { file: "exercices", type: "Exercices", path: "exercices" },
  { file: "ds", type: "DS", path: "ds" },
];

export async function GET() {
  const entries: SearchEntry[] = [
    { title: "Séance du jour", text: "agent de révision programme planning quoi réviser choisir ses chapitres durée tuteur ia coach", href: "/agent" },
    { title: "Devoirs surveillés", text: "ds devoir sujet corrigé note barème", href: "/devoirs" },
    { title: "Annales officielles", text: "sujets rapports de jury concours", href: "/annales" },
    { title: "Formulaires à imprimer", text: "formules pdf a4", href: "/formulaires" },
    { title: "Khôlles", text: "colle oral planche tirage", href: "/kholle" },
    { title: "Test chronométré", text: "examen qcm anglais", href: "/examen" },
    { title: "Travailler l'anglais", text: "entraînement qcm cartes grammaire vocabulaire articles mélange", href: "/entrainement-anglais" },
    {
      title: "Après la prépa ATS : écoles et autres voies",
      text: `orientation écoles d'ingénieurs places frais public privé apprentissage vœux université licence ${[...DOMAINS.map((domain) => domain.label), ...SCHOOLS.map((school) => school.name)].join(" ")}`,
      href: "/orientation",
    },
    { title: "Simulateur de Bode", text: "gain phase filtre réponse indicielle asservissement", href: "/simulateur-bode" },
    { title: "Simulateur de Fourier et de Newton", text: "harmoniques spectre gibbs parseval", href: "/simulateur-fourier" },
    { title: "Cartes du jour et erreurs", text: "carnet d'erreurs flashcards révision sauvegarde progression exporter importer", href: "/cartes-du-jour" },
    { title: "Mentions légales et confidentialité", text: "données personnelles rgpd cookies contact hébergeur droits", href: "/mentions-legales" },
  ].map((page) => ({ ...page, id: page.href, type: "Page", subjectTitle: "Outils", chapterTitle: "" }));

  for (const subject of ATS_CURRICULUM) {
    for (const chapter of subject.chapters) {
      const base = `/${subject.id}/${chapter.id}`;
      const common = {
        subjectTitle: subject.shortTitle,
        chapterTitle: `${chapter.number}. ${chapter.title}`,
      };
      for (const { file, type, path } of FILES) {
        const data = getMdxContent(subject.id, chapter.id, file);
        if (!data) continue;
        const slug = createSlugger();
        entries.push({
          ...common,
          id: `${base}/${path}`,
          type,
          title: file === "ds" ? String(data.frontmatter.title ?? chapter.title) : chapter.title,
          text: "",
          href: `${base}/${path}`,
        });
        for (const section of getSections(data.content)) {
          const id = slug(`## ${section.title}`);
          entries.push({
            ...common,
            id: `${base}/${path}#${id}`,
            type,
            title: section.title.replace(/\*\*/g, ""),
            text: toPlainText(section.text),
            href: `${base}/${path}#${id}`,
          });
        }
      }
      for (const card of getFlashcardsData(subject.id, chapter.id)) {
        entries.push({
          ...common,
          id: card.id,
          type: "Flashcard",
          title: card.front,
          text: toPlainText(card.back),
          href: `${base}/flashcards?carte=${card.id}`,
        });
      }
      for (const question of getQcmData(subject.id, chapter.id)) {
        entries.push({
          ...common,
          id: question.id,
          type: "QCM",
          title: question.question,
          text: "",
          href: `${base}/qcm?question=${question.id}`,
        });
      }
    }
  }
  return NextResponse.json(entries);
}
