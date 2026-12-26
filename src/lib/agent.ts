import type { FlashcardItem, QcmBankItem, SubjectId } from "@/types/pedagogy";
import { ATS_CURRICULUM, isInProgram } from "@/lib/curriculum";
import { getSession, type Session } from "@/lib/concours";
import { getBackground, type Profile } from "@/lib/profile";
import {
  chapterKey,
  chapterLevel,
  isDue,
  LATER_DAYS,
  type ChapterResult,
  type DsRecord,
  type MistakeRecord,
  type SrsCardRecord,
} from "@/lib/srs-storage";
import { drawForSelection } from "@/lib/dynamic-qcm";
import { shuffleArray } from "@/lib/text";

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

export function chapterStates(data: AgentData, subjects: Set<string>, now = Date.now()): ChapterState[] {
  const session = getSession(data.profile.session, now).year;
  const familiar = getBackground(data.profile)?.familiar ?? [];
  return ATS_CURRICULUM.filter((subject) => subjects.has(subject.id)).flatMap((subject) =>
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

/** Prochain chapitre à découvrir dans chaque matière : le second semestre attend février. */
function nextNewChapters(states: ChapterState[], { later, profile }: AgentData, now: number): ChapterState[] {
  const month = new Date(now).getMonth();
  const secondSemester = month >= 1 && month <= 7;
  const bySubject = new Map<string, ChapterState>();
  const fresh = states.filter(
    (s) => !s.started && !(now - (later[chapterKey(s.subjectId, s.chapterId)] ?? 0) < LATER_DAYS * DAY)
  );
  // Dans un semestre : d'abord ce que le diplôme aborde peu, en dernier ce qui lui est familier.
  const background = getBackground(profile);
  const rank = (s: ChapterState) => {
    const key = chapterKey(s.subjectId, s.chapterId);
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

/** Questions d'un chapitre, d'abord celles dont la difficulté convient au niveau. */
function pickQuestions(state: ChapterState, bank: QcmBankItem[], count: number, avoid: Set<string>): QcmBankItem[] {
  const target = state.level < 30 ? 0 : state.level < 60 ? 1 : 2;
  const own = shuffleArray(
    bank.filter((i) => i.subjectId === state.subjectId && i.chapterId === state.chapterId && !avoid.has(i.question.id))
  ).sort((a, b) => Math.abs(RANK[a.question.difficulty] - target) - Math.abs(RANK[b.question.difficulty] - target));
  const model = own[0];
  // Une question à valeurs aléatoires par chapitre, quand il en existe : on ne peut pas l'apprendre par cœur.
  const random = model
    ? drawForSelection(new Set([chapterKey(state.subjectId, state.chapterId)]), 1).map(({ question }) => ({ ...model, question }))
    : [];
  const picked = [...own.slice(0, Math.max(0, count - random.length)), ...random].slice(0, count);
  picked.forEach((item) => avoid.add(item.question.id));
  return picked.sort((a, b) => RANK[a.question.difficulty] - RANK[b.question.difficulty]);
}

/** Alterne les listes : A1 B1 C1 A2 B2... Changer de chapitre à chaque question fixe mieux que les enchaîner. */
export function interleave<T>(lists: T[][]): T[] {
  const result: T[] = [];
  for (let i = 0; i < Math.max(0, ...lists.map((list) => list.length)); i++) {
    for (const list of lists) if (i < list.length) result.push(list[i]);
  }
  return result;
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

const block = (title: string, reason: string, seconds: number, items: SessionItem[]): SessionBlock => ({
  title,
  reason,
  minutes: Math.max(1, Math.round(seconds / 60)),
  items,
});
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function buildSession(
  data: AgentData,
  options: { minutes: number; subjects: Set<string>; now?: number }
): SessionBlock[] {
  const { minutes, subjects, now = Date.now() } = options;
  const blocks: SessionBlock[] = [];
  const session = getSession(data.profile.session, now).year;
  const states = chapterStates(data, subjects, now);
  const avoid = new Set<string>();
  let left = minutes * 60;

  // Séance longue : un tiers du temps sur papier, comme au concours.
  const paper = minutes >= 40 ? Math.round(minutes / 3) : 0;
  left -= paper * 60;

  // 1. Cartes arrivées à échéance, les plus en retard d'abord.
  const due = data.cards
    .filter((card) => subjects.has(card.subjectId ?? "") && isInProgram(card.subjectId ?? "", card.chapterId ?? "", session) && data.records[card.id] && isDue(data.records[card.id], now))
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
    .filter((record) => subjects.has(record.subjectId) && isInProgram(record.subjectId, record.chapterId, session))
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

  // 3. Deux ou trois matières, un chapitre dans chacune, avec au plus un chapitre nouveau.
  const focus = pickFocus(
    [...states.filter((s) => s.started && s.level < 90), ...nextNewChapters(states, data, now)],
    minutes <= 20 ? 2 : 3
  );

  const fresh = focus.find((state) => !state.started);
  if (fresh && left >= SHEET_TIME) {
    const cards = data.cards
      .filter((card) => card.subjectId === fresh.subjectId && card.chapterId === fresh.chapterId)
      .slice(0, 5);
    const seconds = SHEET_TIME + cards.length * CARD_TIME;
    left -= seconds;
    blocks.push(
      block(`Nouveau : ${fresh.label}`, `${fresh.title}. Lis la fiche, puis vérifie ce que tu as retenu.`, seconds, [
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
      const names = focus.map((s) => `${s.label} (${s.started ? `niveau ${s.level} %` : "nouveau"})`).join(", ");
      blocks.push(
        block(plural(questions.length, "question"), `Mélangées, comme au concours : ${names}.`, questions.length * QUESTION_TIME,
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
export function buildDiagnostic(data: AgentData, subjects: Set<string>): SessionBlock[] {
  const states = chapterStates(data, subjects).filter((state) => state.semester === 1);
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

/**
 * Rythme pour amener les chapitres à 60 %.
 * Avant la rentrée, l'objectif est le premier semestre ; ensuite, tout le programme avant l'écrit.
 */
export function weeklyPace(states: ChapterState[], session: Session, now = Date.now()) {
  const ahead = now < new Date(session.schoolStart).getTime();
  const goal = ahead ? states.filter((state) => state.semester === 1) : states;
  const remaining = goal.filter((state) => state.level < 60).length;
  const target = new Date(ahead ? session.schoolStart : session.writtenStart).getTime();
  const weeks = Math.max(0, Math.floor((target - now) / (7 * DAY)));
  return { ahead, total: goal.length, remaining, weeks, perWeek: weeks > 0 ? Math.ceil(remaining / weeks) : remaining };
}
