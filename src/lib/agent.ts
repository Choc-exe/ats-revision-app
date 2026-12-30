import type { FlashcardItem, QcmBankItem, SubjectId } from "@/types/pedagogy";
import { ATS_CURRICULUM, isInProgram } from "@/lib/curriculum";
import { getSession, type Session } from "@/lib/concours";
import { modeOf, type AgentChoice, type ProgramMode } from "@/lib/agent-choice";
import { getBackground, type Profile } from "@/lib/profile";
import {
  chapterKey,
  chapterLevel,
  GOAL_LEVEL,
  isDue,
  LATER_DAYS,
  type ChapterResult,
  type DsRecord,
  type MistakeRecord,
  type SrsCardRecord,
} from "@/lib/srs-storage";
import { drawForSelection } from "@/lib/dynamic-qcm";
import { orderBank, orderCards, questionTier } from "@/lib/priority";
import { interleave, shuffleArray } from "@/lib/text";

/**
 * Agent de révision : il construit une séance à partir de la progression.
 * Ordre de travail : ce qui va être oublié (cartes), ce qui a été raté (erreurs),
 * puis des questions dans deux ou trois matières. Une matière est tirée d'autant plus souvent
 * que son coefficient est élevé, que son niveau est bas et qu'elle n'a pas été vue depuis longtemps.
 */
const DAY = 24 * 60 * 60 * 1000;

/** Coefficients de l'écrit et de l'oral, notice 2027. L'informatique compte dans les maths et la physique. */
const WEIGHTS: Record<SubjectId, number> = {
  mathematiques: 5,
  "physique-chimie": 5,
  sii: 6,
  anglais: 4,
  "francais-philosophie": 2,
  informatique: 1,
};

/** Durées moyennes, en secondes. */
const CARD_TIME = 30;
const QUESTION_TIME = 75;
const SHEET_TIME = 300;

export type SessionItem =
  | { kind: "card"; card: FlashcardItem }
  | { kind: "question"; item: QcmBankItem; retry?: boolean }
  | { kind: "read"; subjectId: string; chapterId: string; label: string }
  | { kind: "work"; href: string; label: string; minutes: number };

export interface SessionBlock {
  title: string;
  reason: string;
  minutes: number;
  items: SessionItem[];
}

export interface ChapterState {
  subjectId: SubjectId;
  chapterId: string;
  label: string;
  title: string;
  semester: 1 | 2;
  level: number;
  started: boolean;
  /** Besoin de travail : grand si le niveau est bas ou si le chapitre n'a pas été vu depuis longtemps. */
  need: number;
}

export interface AgentData {
  cards: FlashcardItem[];
  bank: QcmBankItem[];
  records: Record<string, SrsCardRecord>;
  mistakes: Record<string, MistakeRecord>;
  results: Record<string, ChapterResult>;
  ds: Record<string, DsRecord>;
  /** Chapitres pas encore étudiés, avec la date où l'élève l'a dit. */
  later: Record<string, number>;
  profile: Profile;
}

export function chapterStates(data: AgentData, now = Date.now()): ChapterState[] {
  const session = getSession(data.profile.session, now).year;
  const familiar = getBackground(data.profile)?.familiar ?? [];
  return ATS_CURRICULUM.flatMap((subject) =>
    subject.chapters.filter((chapter) => isInProgram(subject.id, chapter.id, session)).map((chapter) => {
      const key = chapterKey(subject.id, chapter.id);
      const own = Object.values(data.records).filter((r) => r.subjectId === subject.id && r.chapterId === chapter.id);
      const cardCount = data.cards.filter((c) => c.subjectId === subject.id && c.chapterId === chapter.id).length;
      const level = chapterLevel(subject.id, chapter.id, cardCount, data.records, data.results, data.ds);
      const lastSeen = Math.max(
        data.results[key]?.date ?? 0,
        data.ds[key]?.date ?? 0,
        ...own.map((r) => r.dueTimestamp - r.intervalDays * DAY)
      );
      const started = lastSeen > 0;
      // Un chapitre vu il y a un mois pèse deux fois plus qu'un chapitre vu aujourd'hui.
      const forgetting = started ? 1 + Math.min(30, Math.max(0, now - lastSeen) / DAY) / 30 : 1;
      return {
        subjectId: subject.id,
        chapterId: chapter.id,
        label: `${subject.shortTitle} ${chapter.number}`,
        title: chapter.title,
        semester: chapter.semester,
        level,
        started,
        // Un chapitre jamais ouvert mais proche du diplôme passe après les autres.
        need: (1 - level / 100) * forgetting * (started ? 1 : familiar.includes(key) ? 0.5 : 0.8),
      };
    })
  );
}

const keyOf = (state: ChapterState) => chapterKey(state.subjectId, state.chapterId);
/** Vrai tant qu'aucun chapitre n'a été travaillé. */
export const isBeginner = (states: ChapterState[]) => states.every((state) => !state.started);

/** Prochain chapitre à découvrir dans chaque matière : le second semestre attend février. */
function nextNewChapters(states: ChapterState[], { later, profile }: AgentData, now: number): ChapterState[] {
  const month = new Date(now).getMonth();
  const secondSemester = month >= 1 && month <= 7;
  const bySubject = new Map<string, ChapterState>();
  const fresh = states.filter(
    (s) => !s.started && !(now - (later[keyOf(s)] ?? 0) < LATER_DAYS * DAY)
  );
  // Dans un semestre : d'abord ce que le diplôme aborde peu, en dernier ce qui lui est familier.
  const background = getBackground(profile);
  const rank = (s: ChapterState) => {
    const key = keyOf(s);
    return s.semester * 10 + (background?.first.includes(key) ? 0 : background?.familiar.includes(key) ? 2 : 1);
  };
  const ordered = [...fresh].sort((a, b) => rank(a) - rank(b));
  for (const state of ordered) {
    if (bySubject.has(state.subjectId)) continue;
    const firstSemesterDone = !fresh.some((s) => s.subjectId === state.subjectId && s.semester === 1);
    if (state.semester === 1 || secondSemester || firstSemesterDone) bySubject.set(state.subjectId, state);
  }
  return [...bySubject.values()];
}

const RANK: Record<string, number> = { "Application directe": 0, Calculatoire: 1, Intermédiaire: 1, "Type Concours": 2 };

/** Questions d'un chapitre : jamais vues, puis ratées, puis justes. À égalité, celles dont la difficulté convient au niveau. */
function pickQuestions(state: ChapterState, bank: QcmBankItem[], count: number, avoid: Set<string>): QcmBankItem[] {
  const target = state.level < 30 ? 0 : state.level < 60 ? 1 : 2;
  // Priorité commune (jamais vues, ratées, justes) ; dans les questions retenues, la difficulté adaptée d'abord.
  const own = orderBank(
    bank.filter((i) => i.subjectId === state.subjectId && i.chapterId === state.chapterId && !avoid.has(i.question.id))
  );
  const gap = (item: QcmBankItem) => Math.abs(RANK[item.question.difficulty] - target);
  const tierOf = questionTier();
  own.sort((a, b) => tierOf(a) - tierOf(b) || gap(a) - gap(b));
  const model = own[0];
  // Une question à valeurs aléatoires par chapitre, quand il en existe : on ne peut pas l'apprendre par cœur.
  const random = model
    ? drawForSelection(new Set([keyOf(state)]), 1).map(({ question }) => ({ ...model, question }))
    : [];
  const picked = [...own.slice(0, Math.max(0, count - random.length)), ...random].slice(0, count);
  picked.forEach((item) => avoid.add(item.question.id));
  return picked.sort((a, b) => RANK[a.question.difficulty] - RANK[b.question.difficulty]);
}

/** Tire des matières différentes au sort, selon coefficient × besoin moyen, puis le chapitre le plus faible de chacune. */
function pickFocus(candidates: ChapterState[], count: number): ChapterState[] {
  const pool = new Map<SubjectId, ChapterState[]>();
  for (const state of [...candidates].sort((a, b) => b.need - a.need)) {
    pool.set(state.subjectId, [...(pool.get(state.subjectId) ?? []), state]);
  }
  const focus: ChapterState[] = [];
  const take = () => {
    const allowed = (states: ChapterState[]) => states.find((s) => s.started || !focus.some((f) => !f.started));
    const options = [...pool].flatMap(([subjectId, states]) => {
      const best = allowed(states);
      const mean = states.reduce((sum, s) => sum + s.need, 0) / states.length;
      return best ? [{ best, weight: WEIGHTS[subjectId] * mean }] : [];
    });
    let ticket = Math.random() * options.reduce((sum, option) => sum + option.weight, 0);
    return options.find((option) => (ticket -= option.weight) <= 0)?.best ?? options[0]?.best;
  };
  while (focus.length < count) {
    const chosen = take();
    if (!chosen) break;
    focus.push(chosen);
    pool.delete(chosen.subjectId);
  }
  // Une seule matière cochée : on complète avec ses autres chapitres.
  for (const state of [...candidates].sort((a, b) => b.need - a.need)) {
    if (focus.length >= count) break;
    if (!focus.includes(state) && (state.started || !focus.some((f) => !f.started))) focus.push(state);
  }
  return focus;
}

/**
 * Chapitres cochés par l'élève : ils passent tous, même déjà sus ou jamais ouverts.
 * S'il y en a trop pour le temps choisi, un tirage retient surtout ceux qui en ont besoin.
 */
function pickChosen(states: ChapterState[], minutes: number): ChapterState[] {
  const room = Math.max(2, Math.floor(minutes / 5));
  const drawn = states.map((state) => ({ state, ticket: Math.random() ** (1 / Math.max(0.01, state.need)) }));
  const kept = states.length <= room ? drawn : drawn.sort((a, b) => b.ticket - a.ticket).slice(0, room);
  return kept.map(({ state }) => state).sort((a, b) => b.need - a.need);
}

/** « Ondes (niveau 40 %), Mécanique du point (nouveau) et 3 autres ». */
function nameStates(states: ChapterState[]): string {
  const names = states.map((s) => `${s.title} (${s.started ? `niveau ${s.level}\u00a0%` : "nouveau"})`);
  return names.length > 4 ? `${names.slice(0, 3).join(", ")} et ${names.length - 3} autres chapitres` : names.join(", ");
}

const block = (title: string, reason: string, seconds: number, items: SessionItem[]): SessionBlock => ({
  title,
  reason,
  minutes: Math.max(1, Math.round(seconds / 60)),
  items,
});
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function buildSession(
  data: AgentData,
  options: {
    minutes: number;
    /** Seulement ces chapitres. Sans ce choix, l'agent pioche dans tout le programme. */
    chapters?: string[];
    now?: number;
  }
): SessionBlock[] {
  const { minutes, chapters, now = Date.now() } = options;
  const blocks: SessionBlock[] = [];
  const session = getSession(data.profile.session, now).year;
  const chosen = chapters && new Set(chapters);
  const wanted = (subjectId = "", chapterId = "") =>
    isInProgram(subjectId, chapterId, session) && (!chosen || chosen.has(chapterKey(subjectId, chapterId)));
  const states = chapterStates(data, now).filter((state) => wanted(state.subjectId, state.chapterId));
  const avoid = new Set<string>();
  let left = minutes * 60;

  // Séance longue : un tiers du temps sur papier, comme au concours.
  const paper = minutes >= 40 ? Math.round(minutes / 3) : 0;
  left -= paper * 60;

  // 1. Cartes arrivées à échéance, les plus en retard d'abord.
  const due = data.cards
    .filter((card) => wanted(card.subjectId, card.chapterId) && data.records[card.id] && isDue(data.records[card.id], now))
    .sort((a, b) => data.records[a.id].dueTimestamp - data.records[b.id].dueTimestamp)
    .slice(0, Math.floor((left * 0.35) / CARD_TIME));
  if (due.length > 0) {
    const seconds = due.length * CARD_TIME;
    left -= seconds;
    blocks.push(
      block(`${plural(due.length, "carte")} à revoir`, "Tu les as apprises : c'est le jour où tu risques de les oublier.", seconds,
        due.map((card) => ({ kind: "card", card })))
    );
  }

  // 2. Erreurs du carnet, les plus fréquentes d'abord.
  const byId = new Map(data.bank.map((item) => [item.question.id, item]));
  const errors = Object.values(data.mistakes)
    .filter((record) => wanted(record.subjectId, record.chapterId))
    .sort((a, b) => b.wrongCount - a.wrongCount || a.lastFailedAt - b.lastFailedAt)
    .flatMap((record): QcmBankItem[] => {
      const question = record.question ?? byId.get(record.questionId)?.question;
      if (!question) return [];
      const { subjectId, subjectTitle, chapterId, chapterTitle } = record;
      return [{ subjectId, subjectTitle, chapterId, chapterTitle, question }];
    })
    .slice(0, Math.max(1, Math.floor((left * 0.3) / QUESTION_TIME)));
  if (errors.length > 0) {
    errors.forEach((item) => avoid.add(item.question.id));
    const seconds = errors.length * QUESTION_TIME;
    left -= seconds;
    blocks.push(
      block(`${plural(errors.length, "erreur")} à refaire`, "Une question sort du carnet après deux bonnes réponses de suite.", seconds,
        errors.map((item) => ({ kind: "question", item })))
    );
  }

  // 3. Les chapitres cochés, ou deux ou trois matières : un chapitre dans chacune, avec au plus un chapitre nouveau.
  const focus = chosen
    ? pickChosen(states, minutes)
    : pickFocus(
        [...states.filter((s) => s.started && s.level < 90), ...nextNewChapters(states, data, now)],
        minutes <= 20 ? 2 : 3
      );

  // Une fiche à lire par tranche de vingt minutes : le reste du temps va aux questions.
  for (const fresh of focus.filter((state) => !state.started).slice(0, Math.max(1, Math.floor(minutes / 20)))) {
    if (left < SHEET_TIME) break;
    const cards = orderCards(
      data.cards.filter((card) => card.subjectId === fresh.subjectId && card.chapterId === fresh.chapterId)
    ).slice(0, 5);
    const seconds = SHEET_TIME + cards.length * CARD_TIME;
    left -= seconds;
    blocks.push(
      block(`Nouveau : ${fresh.title}`, `${fresh.label}. Lis la fiche, puis vérifie ce que tu as retenu.`, seconds, [
        { kind: "read", subjectId: fresh.subjectId, chapterId: fresh.chapterId, label: `${fresh.label}, ${fresh.title}` },
        ...cards.map((card): SessionItem => ({ kind: "card", card })),
      ])
    );
  }

  const count = Math.max(3, Math.floor(left / QUESTION_TIME));
  if (focus.length > 0) {
    const share = Math.ceil(count / focus.length);
    const questions = interleave(focus.map((state) => pickQuestions(state, data.bank, share, avoid))).slice(0, count);
    if (questions.length > 0) {
      const mixed = focus.length > 1 ? "Mélangées, comme au concours. " : "";
      blocks.push(
        block(plural(questions.length, "question"), `${mixed}${nameStates(focus)}.`, questions.length * QUESTION_TIME,
          questions.map((item) => ({ kind: "question", item })))
      );
    }
  }

  // 4. Travail écrit sur papier, dans une matière à sujet rédigé.
  const written = focus.find((state) => state.subjectId !== "anglais") ?? focus[0];
  if (paper > 0 && written) {
    const tab = written.level >= 50 ? "ds" : "exercices";
    blocks.push({
      title: tab === "ds" ? "Une partie de devoir, sur papier" : "Un exercice, sur papier",
      reason: `${written.label}, ${written.title}. Rédige sans regarder le corrigé.`,
      minutes: paper,
      items: [
        {
          kind: "work",
          href: `/${written.subjectId}/${written.chapterId}/${tab}`,
          label: `${written.label}, ${written.title}`,
          minutes: paper,
        },
      ],
    });
  }
  return blocks;
}

/** Première utilisation : une question facile dans douze chapitres du premier semestre, pour situer le niveau. */
export function buildDiagnostic(data: AgentData): SessionBlock[] {
  const states = chapterStates(data).filter((state) => state.semester === 1);
  const lists = ATS_CURRICULUM.map((subject) => states.filter((state) => state.subjectId === subject.id));
  const questions = interleave(lists)
    .slice(0, 12)
    .flatMap((state) => {
      const easy = shuffleArray(
        data.bank.filter(
          (i) =>
            i.subjectId === state.subjectId && i.chapterId === state.chapterId && i.question.difficulty === "Application directe"
        )
      );
      return easy.slice(0, 1);
    });
  return [
    block(
      `Faire le point, ${plural(questions.length, "question")}`,
      "Une question simple par chapitre. Passe celles que tu n'as pas encore étudiées.",
      questions.length * QUESTION_TIME,
      questions.map((item) => ({ kind: "question", item }))
    ),
  ];
}

/** La séance qui correspond aux réglages de l'élève. */
export function sessionFor(data: AgentData, choice: AgentChoice): { mode: ProgramMode; blocks: SessionBlock[] } {
  const mode = modeOf(choice, isBeginner(chapterStates(data)), getSession(data.profile.session).year);
  const chapters = mode === "chapters" ? choice.chapters : undefined;
  return { mode, blocks: mode === "check" ? buildDiagnostic(data) : buildSession(data, { minutes: choice.minutes, chapters }) };
}

/**
 * Rythme pour amener les chapitres à la consigne (`GOAL_LEVEL`).
 * Avant la rentrée, l'objectif est le premier semestre ; ensuite, tout le programme avant l'écrit.
 */
export function weeklyPace(states: ChapterState[], session: Session, now = Date.now()) {
  const ahead = now < new Date(session.schoolStart).getTime();
  const goal = ahead ? states.filter((state) => state.semester === 1) : states;
  const remaining = goal.filter((state) => state.level < GOAL_LEVEL).length;
  const target = new Date(ahead ? session.schoolStart : session.writtenStart).getTime();
  const weeks = Math.max(0, Math.floor((target - now) / (7 * DAY)));
  return { ahead, total: goal.length, remaining, weeks, perWeek: weeks > 0 ? Math.ceil(remaining / weeks) : remaining };
}
