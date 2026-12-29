import { NextResponse } from "next/server";
import { MOCK_EXAM, MOCK_PAPERS } from "@/lib/concours-blanc";
import { solvedHref } from "@/lib/annales-corrigees";
import {
  type MdxContent,
  type MdxFile,
  getFlashcardsData,
  getMdxContent,
  getMockPaper,
  getOralExercises,
  getQcmData,
  getSections,
  getSolvedPapers,
} from "@/lib/content-loader";
import { createSlugger } from "@/components/mdx/heading-ids";
import { ATS_CURRICULUM, getChapterById, getSubjectById } from "@/lib/curriculum";
import { DOMAINS, SCHOOLS } from "@/lib/ecoles";
import { ORALS } from "@/lib/kholles";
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

/** Une entrée pour la page, puis une par titre de partie. */
function pageEntries(
  common: Pick<SearchEntry, "subjectTitle" | "chapterTitle" | "type">,
  href: string,
  title: string,
  data: MdxContent
): SearchEntry[] {
  const slug = createSlugger();
  return [
    { ...common, id: href, title, text: "", href },
    ...getSections(data.content).map((section) => {
      const target = `${href}#${slug(`## ${section.title}`)}`;
      return { ...common, id: target, title: section.title.replace(/\*\*/g, ""), text: toPlainText(section.text), href: target };
    }),
  ];
}

export async function GET() {
  const entries: SearchEntry[] = [
    { title: "Séance du jour", text: "agent de révision programme planning quoi réviser choisir ses chapitres durée tuteur ia coach", href: "/agent" },
    { title: "Devoirs surveillés", text: "ds devoir sujet corrigé note barème", href: "/devoirs" },
    { title: "Concours blanc", text: "cinq épreuves écrites sujet corrigé barème moyenne coefficients horaires", href: `/${MOCK_EXAM}` },
    { title: "Annales officielles", text: "sujets rapports de jury concours", href: "/annales" },
    { title: "Vrais sujets d'anglais", text: "annales qcm corrigé officiel 2022 2023 2024 2025 2026 barème points faibles", href: "/annales/anglais" },
    ...getSolvedPapers().map(({ subjectId, subjectTitle, year, title }) => ({
      title: `Vrai sujet ${year} : ${subjectTitle}`,
      text: `annales corrigé officiel rapport du jury ${title}`,
      href: solvedHref(subjectId, year),
    })),
    { title: "Formulaires à imprimer", text: "formules pdf a4", href: "/formulaires" },
    { title: "Khôlles", text: "colle oral blanc planche tirage passage au tableau examinateur entretien", href: "/kholle" },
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
        const title = file === "ds" ? String(data.frontmatter.title ?? chapter.title) : chapter.title;
        entries.push(...pageEntries({ ...common, type }, `${base}/${path}`, title, data));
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
  for (const paper of MOCK_PAPERS) {
    const data = getMockPaper(paper.id);
    if (!data) continue;
    const common = { subjectTitle: paper.title, chapterTitle: "Concours blanc", type: "DS" as const };
    entries.push(...pageEntries(common, `/${MOCK_EXAM}/${paper.id}`, String(data.frontmatter.title), data));
  }
  for (const exercise of ORALS.flatMap((oral) => getOralExercises(oral.id))) {
    entries.push({
      id: exercise.id,
      type: "Khôlle",
      subjectTitle: getSubjectById(exercise.subjectId)?.shortTitle ?? "",
      chapterTitle: getChapterById(exercise.subjectId, exercise.chapterId)?.title ?? "",
      title: exercise.title,
      text: toPlainText([exercise.context, ...exercise.questions.map((question) => question.prompt)].filter(Boolean).join(" ")),
      href: `/kholle?sujet=${exercise.id}`,
    });
  }
  return NextResponse.json(entries);
}
