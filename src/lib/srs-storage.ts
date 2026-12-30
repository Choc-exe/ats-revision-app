import type { QcmBankItem, QcmSource } from "@/types/pedagogy";
import { cleanProgress } from "@/lib/clean-progress";
import { cleanProfile, clearProfile, getProfile, saveProfile } from "@/lib/profile";

/** Toute la progression est gardée dans le navigateur (localStorage), sous ces clés. */
const SRS_KEY = "ats-major-srs-v1";
const MISTAKES_KEY = "ats-major-mistakes-v1";
const RESULTS_KEY = "ats-results-v1";
const DS_KEY = "ats-ds-v1";
const SESSIONS_KEY = "ats-sessions-v1";
/** Niveau moyen du programme, un nombre par jour : la courbe de l'accueil. */
const LEVELS_KEY = "ats-levels-v1";
const LATER_KEY = "ats-later-v1";
/** Le nom date de l'onglet Anglais ; il est gardé pour ne pas perdre ce qui est déjà enregistré. */
const SEEN_KEY = "ats-english-seen-v1";
/** Erreurs sorties du carnet, avec la date : une autre copie de la progression ne doit pas les faire revenir. */
const CLEARED_KEY = "ats-cleared-v1";

/** Prévient la synchronisation qu'il y a du nouveau à envoyer. */
export const PROGRESS_CHANGED = "ats-progress-changed";
/** Prévient les pages ouvertes qu'une progression vient d'être ajoutée depuis un autre appareil. */
export const PROGRESS_MERGED = "ats-progress-merged";
let merging = false;

const DAY = 24 * 60 * 60 * 1000;
/** Une carte revue à 5 jours ou plus est considérée comme sue. */
export const MASTERED_INTERVAL = 5;
/** Nombre de cartes sues qui valide la part « cartes » d'un chapitre, même s'il en a davantage. */
const FULL_DECK = 30;
/** Une erreur sort du carnet après ce nombre de bonnes réponses de suite. */
export const SUCCESSES_TO_CLEAR = 2;

export type SrsRating = "again" | "good" | "easy";

export interface SrsCardRecord {
  cardId: string;
  subjectId: string;
  chapterId: string;
  intervalDays: number;
  dueTimestamp: number;
  reviews: number;
  lastRating: SrsRating;
}

export interface MistakeRecord {
  questionId: string;
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  questionText: string;
  correctAnswerText: string;
  keyFormula?: string;
  wrongCount: number;
  lastFailedAt: number;
  /** Question complète, pour pouvoir la refaire (absente des erreurs enregistrées avant 2027). */
  question?: QcmSource;
  successes?: number;
}

export interface ChapterResult {
  best: number;
  last: number;
  date: number;
}

/** Note donnée par l'élève à son devoir, question par question. */
export interface DsRecord {
  score: number;
  max: number;
  date: number;
  /** Questions qui n'ont pas eu tous les points. */
  missed: string[];
}

export interface SessionRecord {
  date: number;
  minutes: number;
  right: number;
  questions: number;
  cards: number;
}

function read<T>(key: string): Record<string, T> {
  if (typeof window === "undefined") return {};
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou bloqué : le site continue de fonctionner sans enregistrer.
  }
  if (!merging) window.dispatchEvent(new Event(PROGRESS_CHANGED));
}

/** Questions et cartes retirées du site : elles disparaissent aussi de la progression enregistrée. */
const REMOVED = [
  "qcm-sii-01-12", "qcm-sii-02-09", "qcm-sii-02-10", "qcm-sii-03-26",
  "qcm-sii-04-09", "qcm-sii-05-07", "qcm-sii-05-11", "qcm-sii-06-09",
  "qcm-sii-07-11", "qcm-info-02-10", "qcm-info-02-13", "qcm-phys-03-06",
  "qcm-phys-03-12", "qcm-phys-04-06", "qcm-phys-04-10", "qcm-phys-04-11",
  "qcm-phys-06-09", "qcm-phys-08-17", "qcm-math-03-08", "qcm-math-06-07",
  "qcm-math-10-11", "qcm-math-10-12", "qcm-math-11-28", "qcm-math-12-07",
  "qcm-math-12-20", "qcm-math-12-21", "qcm-math-12-27", "qcm-math-13-19",
  "qcm-math-13-25", "qcm-fr-01-05", "qcm-fr-01-11", "qcm-fr-02-09",
  "qcm-fr-02-10", "qcm-ang-03-14", "qcm-ang-03-15", "qcm-ang-03-58",
  "fc-sii-04-09", "fc-sii-04-11", "sii-05-fc-02", "fc-math-06-25",
  "fc-math-11-24", "fc-math-12-17", "fc-math-12-24", "fc-math-12-25",
  "fc-math-13-13", "fc-math-13-21",
  "qcm-math-01-10", "qcm-math-01-26", "fc-math-01-13", "fc-math-01-18",
  "qcm-ang-02-02",
  "qcm-ang-02-03",
  "qcm-ang-02-04",
  "qcm-ang-02-05",
  "qcm-ang-02-07",
  "qcm-ang-02-12",
  "qcm-ang-02-38",
  "qcm-ang-02-39",
  "fc-ang-02-02",
  "fc-ang-02-03",
  "fc-ang-02-04",
  "qcm-phys-01-06",
  "qcm-phys-01-15",
  "qcm-phys-01-16",
  "qcm-phys-02-04",
  "qcm-phys-02-06",
  "qcm-phys-02-15",
  "qcm-phys-03-15",
  "qcm-phys-03-16",
  "qcm-phys-04-07",
  "qcm-phys-04-12",
  "qcm-phys-05-07",
  "qcm-phys-05-08",
  "qcm-phys-05-10",
  "qcm-phys-06-07",
  "qcm-phys-06-27",
  "qcm-phys-07-06",
  "qcm-phys-08-03",
  "qcm-phys-08-04",
  "qcm-phys-08-05",
  "qcm-phys-08-06",
  "qcm-phys-08-10",
  "qcm-phys-08-12",
  "qcm-phys-08-14",
  "qcm-phys-09-10",
  "qcm-phys-09-16",
  "qcm-phys-09-17",
  "qcm-math-04-15",
  "qcm-math-05-06",
  "qcm-math-05-28",
  "qcm-math-07-11",
  "qcm-math-07-14",
  "qcm-math-08-12",
  "qcm-sii-02-06",
  "qcm-sii-02-07",
  "qcm-sii-02-08",
  "qcm-sii-03-06",
  "qcm-sii-03-09",
  "qcm-sii-04-05",
  "qcm-sii-04-06",
  "qcm-sii-05-02",
  "qcm-sii-05-03",
  "qcm-sii-05-05",
  "qcm-sii-05-06",
  "qcm-sii-05-10",
  "qcm-sii-05-12",
  "qcm-sii-06-01",
  "qcm-sii-06-05",
  "qcm-sii-07-06",
  "qcm-info-01-06",
  "qcm-info-01-07",
  "qcm-info-01-08",
  "fc-math-11-25", "fc-math-06-13", "fc-math-12-13", "qcm-math-06-24",
];
function withoutRemoved<T>(records: Record<string, T>): Record<string, T> {
  for (const id of REMOVED) delete records[id];
  return records;
}

// ---------------------------------------------------------------- Cartes

export const getSrsRecords = () => withoutRemoved(read<SrsCardRecord>(SRS_KEY));

export function rateFlashcardSrs(params: {
  cardId: string;
  subjectId: string;
  chapterId: string;
  rating: SrsRating;
}): SrsCardRecord {
  const records = getSrsRecords();
  const existing = records[params.cardId];
  const previous = existing?.intervalDays ?? 0;

  let intervalDays = 0; // « À revoir » : la carte revient le jour même.
  if (params.rating === "good") intervalDays = previous <= 0 ? 2 : Math.min(30, previous * 2);
  if (params.rating === "easy") intervalDays = previous <= 0 ? 5 : Math.min(60, previous * 3);

  const updated: SrsCardRecord = {
    cardId: params.cardId,
    subjectId: params.subjectId,
    chapterId: params.chapterId,
    intervalDays,
    dueTimestamp: Date.now() + intervalDays * DAY,
    reviews: (existing?.reviews ?? 0) + 1,
    lastRating: params.rating,
  };
  records[params.cardId] = updated;
  write(SRS_KEY, records);
  return updated;
}

export function isDue(record: SrsCardRecord | undefined, now = Date.now()): boolean {
  return !record || record.dueTimestamp <= now;
}

// ---------------------------------------------------------------- Carnet d'erreurs

export const getMistakesBook = () => withoutRemoved(read<MistakeRecord>(MISTAKES_KEY));

/** Questions auxquelles l'élève a déjà répondu, avec la date : le tirage propose d'abord les autres. */
export const getSeenQuestions = () => withoutRemoved(read<number>(SEEN_KEY));
function markSeen(questionId: string) {
  // Une question à valeurs aléatoires ne revient jamais à l'identique.
  if (!questionId.startsWith("dyn-")) write(SEEN_KEY, { ...getSeenQuestions(), [questionId]: Date.now() });
}

export function recordQcmMistake(item: QcmBankItem) {
  const book = getMistakesBook();
  const { question } = item;
  markSeen(question.id);
  book[question.id] = {
    questionId: question.id,
    subjectId: item.subjectId,
    subjectTitle: item.subjectTitle,
    chapterId: item.chapterId,
    chapterTitle: item.chapterTitle,
    questionText: question.question,
    correctAnswerText: question.options[question.correct],
    keyFormula: question.keyFormula,
    question,
    wrongCount: (book[question.id]?.wrongCount ?? 0) + 1,
    lastFailedAt: Date.now(),
    successes: 0,
  };
  write(MISTAKES_KEY, book);
}

/**
 * Remet la version du site dans une erreur enregistrée. Sa copie peut dater d'avant une correction,
 * ou venir d'un fichier importé dont les réponses ont été changées.
 */
export function refreshMistake(record: MistakeRecord, item: QcmBankItem | undefined): MistakeRecord {
  if (!item) return record;
  const { question } = item;
  return { ...record, question, questionText: question.question, correctAnswerText: question.options[question.correct] };
}

/** Bonne réponse à une question du carnet : elle en sort après deux réussites de suite. */
export function recordQcmSuccess(questionId: string): "removed" | "kept" | "absent" {
  markSeen(questionId);
  const book = getMistakesBook();
  const entry = book[questionId];
  if (!entry) return "absent";
  entry.successes = (entry.successes ?? 0) + 1;
  const removed = entry.successes >= SUCCESSES_TO_CLEAR;
  if (removed) {
    delete book[questionId];
    markCleared(questionId);
  }
  write(MISTAKES_KEY, book);
  return removed ? "removed" : "kept";
}

function markCleared(questionId: string) {
  write(CLEARED_KEY, { ...read<number>(CLEARED_KEY), [questionId]: Date.now() });
}

export function removeMistake(questionId: string) {
  const book = getMistakesBook();
  delete book[questionId];
  markCleared(questionId);
  write(MISTAKES_KEY, book);
}

/** Annule un retrait. La date est refaite : une autre copie de la progression ne l'effacera pas à nouveau. */
export function restoreMistake(record: MistakeRecord) {
  write(MISTAKES_KEY, { ...getMistakesBook(), [record.questionId]: { ...record, lastFailedAt: Date.now() } });
}

// ---------------------------------------------------------------- Résultats par chapitre

export const chapterKey = (subjectId: string, chapterId: string) => `${subjectId}/${chapterId}`;
export const getChapterResults = () => read<ChapterResult>(RESULTS_KEY);

/** Enregistre un score de QCM entre 0 et 1. */
export function saveChapterResult(subjectId: string, chapterId: string, score: number) {
  const results = getChapterResults();
  const key = chapterKey(subjectId, chapterId);
  results[key] = { best: Math.max(score, results[key]?.best ?? 0), last: score, date: Date.now() };
  write(RESULTS_KEY, results);
}

/**
 * Réponse isolée (séance de l'agent) : le score du chapitre avance d'un quart vers 0 ou vers 1.
 * Une seule réponse ne suffit donc ni à valider ni à effondrer un chapitre.
 */
export function recordAnswer(subjectId: string, chapterId: string, right: boolean) {
  const results = getChapterResults();
  const previous = results[chapterKey(subjectId, chapterId)]?.last ?? 0;
  saveChapterResult(subjectId, chapterId, previous + 0.25 * ((right ? 1 : 0) - previous));
}

// ---------------------------------------------------------------- Devoirs et séances

export const getDsRecords = () => read<DsRecord>(DS_KEY);

export function saveDsRecord(key: string, record: DsRecord) {
  write(DS_KEY, { ...getDsRecords(), [key]: record });
}

/** Chapitres pas encore étudiés : l'agent ne les propose plus pendant deux semaines. */
export const LATER_DAYS = 14;
export const getLaterChapters = () => read<number>(LATER_KEY);
export function markLater(subjectId: string, chapterId: string) {
  write(LATER_KEY, { ...getLaterChapters(), [chapterKey(subjectId, chapterId)]: Date.now() });
}

/** Séances de l'agent, rangées par date. */
export const getSessions = () => Object.values(read<SessionRecord>(SESSIONS_KEY)).sort((a, b) => a.date - b.date);

export function saveSession(session: SessionRecord) {
  write(SESSIONS_KEY, { ...read<SessionRecord>(SESSIONS_KEY), [session.date]: session });
}

/** Niveau à atteindre dans chaque chapitre avant les écrits : la consigne. */
export const GOAL_LEVEL = 60;

/** Niveau moyen de chaque jour, du plus ancien au plus récent : [« 2026-12-30 », 33.4]. */
export const getLevels = () => Object.entries(read<number>(LEVELS_KEY)).sort(([a], [b]) => a.localeCompare(b));

/** Garde le meilleur niveau du jour. */
export function saveLevel(level: number, date = new Date()) {
  const day = date.toLocaleDateString("sv-SE");
  const levels = read<number>(LEVELS_KEY);
  if (level > (levels[day] ?? 0)) write(LEVELS_KEY, { ...levels, [day]: level });
}

/** Niveau d'un chapitre de 0 à 100 : moyenne des cartes sues, du score de QCM et du DS s'il est noté. */
export function chapterLevel(
  subjectId: string,
  chapterId: string,
  cardCount: number,
  records: Record<string, SrsCardRecord>,
  results: Record<string, ChapterResult>,
  ds: Record<string, DsRecord> = {}
): number {
  const known = Object.values(records).filter(
    (r) => r.subjectId === subjectId && r.chapterId === chapterId && r.intervalDays >= MASTERED_INTERVAL
  ).length;
  // Dans un gros paquet, trente cartes sues suffisent.
  const cards = cardCount > 0 ? Math.min(1, known / Math.min(cardCount, FULL_DECK)) : 0;
  const qcm = results[chapterKey(subjectId, chapterId)]?.last ?? 0;
  const homework = ds[chapterKey(subjectId, chapterId)];
  const parts = homework && homework.max > 0 ? [cards, qcm, homework.score / homework.max] : [cards, qcm];
  return Math.round((100 * parts.reduce((sum, part) => sum + part, 0)) / parts.length);
}

// ---------------------------------------------------------------- Sauvegarde et fusion

const PROGRESS_KEYS = [SRS_KEY, MISTAKES_KEY, RESULTS_KEY, DS_KEY, SESSIONS_KEY, LEVELS_KEY, LATER_KEY, SEEN_KEY, CLEARED_KEY];
/** Travail en cours et derniers réglages : pas synchronisés, mais la personne suivante ne doit pas les trouver. */
const LOCAL_KEYS = ["ats-exam-current-v1", "ats-agent-v1", "ats-english-choice-v1", "ats-annales-anglais-v1", "ats-annales-corrigees-v1", "ats-kholle-v1", "ats-last-page-v1", "ats-orientation-v1"];
const QCM_SESSION = "ats-qcm-session:";

/** Toute la progression en un seul texte : fichier de sauvegarde ou envoi vers le compte. */
export function exportProgress(): string {
  return JSON.stringify({
    app: "prepa-ats",
    version: 1,
    date: new Date().toISOString(),
    cards: getSrsRecords(),
    mistakes: getMistakesBook(),
    results: getChapterResults(),
    ds: getDsRecords(),
    sessions: read<SessionRecord>(SESSIONS_KEY),
    levels: read<number>(LEVELS_KEY),
    seen: getSeenQuestions(),
    later: getLaterChapters(),
    cleared: read<number>(CLEARED_KEY),
    profile: getProfile(),
  });
}

export const hasProgress = () => PROGRESS_KEYS.some((key) => Object.keys(read(key)).length > 0);

/** Vide la progression de cet appareil (déconnexion d'un compte). */
export function clearProgress() {
  try {
    for (const key of [...PROGRESS_KEYS, ...LOCAL_KEYS]) localStorage.removeItem(key);
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(QCM_SESSION)) sessionStorage.removeItem(key);
  } catch {
    // Stockage bloqué : il n'y avait rien d'enregistré.
  }
  clearProfile();
}

/** Garde la plus grande valeur pour chaque clé : la date la plus récente, ou le meilleur niveau du jour. */
function mergeMax(current: Record<string, number>, added: Record<string, number>): Record<string, number> {
  for (const [id, value] of Object.entries(added)) current[id] = Math.max(value, current[id] ?? 0);
  return current;
}

/**
 * Relit une sauvegarde et la fusionne avec la progression présente : rien n'est perdu.
 * Le résultat ne dépend pas de l'ordre : deux appareils qui échangent leurs copies arrivent au même état.
 */
export function importProgress(json: string): { cards: number; mistakes: number } {
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde du site.");
  }
  if (data?.app !== "prepa-ats" || typeof data.cards !== "object" || typeof data.mistakes !== "object") {
    throw new Error("Ce fichier n'est pas une sauvegarde du site.");
  }
  // Le fichier a pu être modifié par quelqu'un d'autre : on ne garde que des valeurs contrôlées.
  const added = cleanProgress(data);

  // Cartes : l'enregistrement le plus travaillé ; à égalité, celui qui fait revenir la carte le plus tôt.
  const cards = getSrsRecords();
  for (const [id, record] of Object.entries(added.cards)) {
    const own = cards[id];
    const more = record.reviews - (own?.reviews ?? 0);
    if (!own || more > 0 || (more === 0 && record.dueTimestamp < own.dueTimestamp)) cards[id] = record;
  }

  // Erreurs : la plus récente ; à égalité, celle qui a le plus de réussites. Une erreur effacée ne revient pas.
  const cleared = mergeMax(read<number>(CLEARED_KEY), added.cleared);
  const mistakes = getMistakesBook();
  for (const [id, record] of Object.entries(added.mistakes)) {
    const own = mistakes[id];
    const later = record.lastFailedAt - (own?.lastFailedAt ?? 0);
    if (!own || later > 0 || (later === 0 && (record.successes ?? 0) > (own.successes ?? 0))) mistakes[id] = record;
  }
  for (const [id, record] of Object.entries(mistakes)) {
    if ((cleared[id] ?? 0) >= record.lastFailedAt) delete mistakes[id];
  }

  const results = getChapterResults();
  for (const [key, result] of Object.entries(added.results)) {
    const own = results[key];
    const latest = !own || result.date > own.date ? result : own;
    results[key] = { ...latest, best: Math.max(result.best, own?.best ?? 0) };
  }

  const ds = getDsRecords();
  for (const [key, record] of Object.entries(added.ds)) {
    if (!ds[key] || record.date > ds[key].date) ds[key] = record;
  }

  // Le profil déjà choisi sur cet appareil est gardé.
  const profile = getProfile();
  const saved = cleanProfile(data.profile);

  merging = true;
  try {
    write(SRS_KEY, cards);
    write(CLEARED_KEY, cleared);
    write(MISTAKES_KEY, mistakes);
    write(RESULTS_KEY, results);
    write(DS_KEY, ds);
    write(SESSIONS_KEY, { ...added.sessions, ...read<SessionRecord>(SESSIONS_KEY) });
    write(LEVELS_KEY, mergeMax(read<number>(LEVELS_KEY), added.levels));
    write(SEEN_KEY, mergeMax(getSeenQuestions(), added.seen));
    write(LATER_KEY, mergeMax(getLaterChapters(), added.later));
    saveProfile({ session: profile.session ?? saved.session, background: profile.background ?? saved.background });
  } finally {
    merging = false;
  }
  window.dispatchEvent(new Event(PROGRESS_MERGED));
  return { cards: Object.keys(added.cards).length, mistakes: Object.keys(added.mistakes).length };
}
