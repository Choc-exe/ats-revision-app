import type { ChapterMeta, SubjectMeta } from "@/types/pedagogy";

/**
 * Menu du site. « id » est le nom du dossier dans content/<matière>/.
 * Pour changer l'ordre des chapitres (par exemple selon la progression de la classe),
 * il suffit de déplacer les lignes : les dossiers et la progression enregistrée ne changent pas.
 * « sessions » réserve un chapitre à certaines sessions du concours : l'agent ne le propose pas pour les autres.
 */
export const ATS_CURRICULUM: SubjectMeta[] = [
  {
    id: "physique-chimie",
    title: "Physique-Chimie",
    shortTitle: "Physique-Chimie",
    chapters: [
      { id: "01-mouvement-et-interactions", number: "01", semester: 1, title: "Mécanique du point" },
      { id: "02-energie-conversion-transferts", number: "02", semester: 1, title: "Thermodynamique et machines thermiques" },
      { id: "03-electrocinetique-regimes-sinusoidaux", number: "03", semester: 1, title: "Circuits électriques : régimes transitoires et sinusoïdaux" },
      { id: "04-fluides-repos-ecoulement", number: "04", semester: 2, title: "Mécanique des fluides" },
      { id: "05-transferts-thermiques", number: "05", semester: 2, title: "Transferts thermiques" },
      { id: "06-electromagnetisme", number: "06", semester: 2, title: "Électrostatique, magnétisme et induction" },
      { id: "07-ondes", number: "07", semester: 2, title: "Ondes" },
      { id: "08-structure-matiere-transformations", number: "08", semester: 1, title: "Structure de la matière et combustions" },
      { id: "09-mesures-incertitudes-regression", number: "09", semester: 1, title: "Mesures et incertitudes" },
    ],
  },
  {
    id: "mathematiques",
    title: "Mathématiques",
    shortTitle: "Mathématiques",
    chapters: [
      { id: "00-raisonnement-calculs-base", number: "00", semester: 1, title: "Raisonnement, ensembles et calculs de base" },
      { id: "01-nombres-complexes", number: "01", semester: 1, title: "Nombres complexes" },
      { id: "02-geometrie-plan-espace", number: "02", semester: 1, title: "Géométrie du plan et de l'espace" },
      { id: "03-equations-differentielles", number: "03", semester: 1, title: "Équations différentielles" },
      { id: "04-systemes-lineaires-matrices", number: "04", semester: 1, title: "Polynômes, systèmes linéaires et matrices" },
      { id: "05-espaces-vectoriels", number: "05", semester: 2, title: "Espaces vectoriels et applications linéaires" },
      { id: "06-reduction-endomorphismes", number: "06", semester: 2, title: "Déterminants, réduction et espaces euclidiens" },
      { id: "07-suites-limites-continuite", number: "07", semester: 1, title: "Suites, limites et continuité" },
      { id: "08-derivabilite-developpements-limites", number: "08", semester: 1, title: "Dérivabilité et développements limités" },
      { id: "09-integration-segments-impropres", number: "09", semester: 2, title: "Intégration et intégrales généralisées" },
      { id: "10-series-numeriques-fourier", number: "10", semester: 2, title: "Séries numériques et séries de Fourier" },
      { id: "11-fonctions-plusieurs-variables", number: "11", semester: 2, title: "Fonctions de plusieurs variables" },
      { id: "12-etude-fonctions-usuelles", number: "12", semester: 1, title: "Étude de fonctions et fonctions usuelles" },
      { id: "13-courbes-parametrees", number: "13", semester: 2, title: "Fonctions vectorielles et courbes paramétrées" },
    ],
  },
  {
    id: "sii",
    title: "Sciences industrielles de l'ingénieur (SII)",
    shortTitle: "Sciences Industrielles",
    chapters: [
      { id: "01-systemes-asservis-slci", number: "01", semester: 1, title: "Systèmes asservis" },
      { id: "02-cinematique-solide", number: "02", semester: 1, title: "Cinématique et liaisons" },
      { id: "03-statique-dynamique-pfd", number: "03", semester: 2, title: "Statique, dynamique et résistance des matériaux" },
      { id: "04-convertisseurs-machines", number: "04", semester: 2, title: "Convertisseurs et machines électriques" },
      { id: "05-ingenierie-systeme-conception-exp", number: "05", semester: 1, title: "Analyse des systèmes, SysML et conception" },
      { id: "06-logique-etats-chronogrammes", number: "06", semester: 1, title: "Logique, diagrammes d'états et chronogrammes" },
      { id: "07-acquerir-communiquer", number: "07", semester: 2, title: "Capteurs, filtres, codage et réseaux" },
    ],
  },
  {
    id: "informatique",
    title: "Informatique (Python)",
    shortTitle: "Informatique",
    chapters: [
      { id: "01-bases-tableaux", number: "01", semester: 1, title: "Bases de Python, tableaux et tris" },
      { id: "02-algorithmique-numerique", number: "02", semester: 2, title: "Méthodes numériques" },
    ],
  },
  {
    id: "francais-philosophie",
    title: "Français-Philosophie",
    shortTitle: "Français-Philo",
    chapters: [
      { id: "01-methodologie-resume-dissertation", number: "01", semester: 1, title: "Méthode du résumé et de la dissertation" },
      { id: "02-themes-oeuvres-concours", number: "02", semester: 1, title: "Utiliser les œuvres dans la dissertation" },
      { id: "03-arcanes-de-la-creation", number: "03", semester: 1, sessions: [2027], title: "Thème 2026-2027 : Les arcanes de la création" },
    ],
  },
  {
    id: "anglais",
    title: "Anglais",
    shortTitle: "Anglais",
    chapters: [
      { id: "01-grammaire-structures-concours", number: "01", semester: 1, title: "Grammaire du QCM" },
      { id: "02-methodologie-qcm-oral", number: "02", semester: 1, title: "Méthode du QCM et de l'oral sur article" },
      { id: "03-vocabulaire-industrie-transition", number: "03", semester: 2, title: "Vocabulaire : industrie, énergie, société" },
    ],
  },
];

export function getSubjectById(id: string) {
  return ATS_CURRICULUM.find((subject) => subject.id === id);
}

/** Retrouve un chapitre par son identifiant, ou par son numéro pour les anciens liens. */
export function getChapterById(subjectId: string, chapterId: string): ChapterMeta | undefined {
  const chapters = getSubjectById(subjectId)?.chapters ?? [];
  return (
    chapters.find((chapter) => chapter.id === chapterId) ??
    chapters.find((chapter) => chapter.id.slice(0, 3) === chapterId.slice(0, 3))
  );
}

/** Le programme sur deux colonnes de même hauteur : 19 chapitres chacune. */
export const SUBJECT_COLUMNS = [
  ["physique-chimie", "sii", "francais-philosophie"],
  ["mathematiques", "informatique", "anglais"],
].map((ids) => ATS_CURRICULUM.filter((subject) => ids.includes(subject.id)));

/** Faux si le chapitre n'est pas au programme de cette session. */
export const isInProgram = (subjectId: string, chapterId: string, session: number) =>
  getChapterById(subjectId, chapterId)?.sessions?.includes(session) ?? true;

export function getAllChapterParams() {
  return ATS_CURRICULUM.flatMap((subject) =>
    subject.chapters.map((chapter) => ({ subject: subject.id as string, chapter: chapter.id }))
  );
}
