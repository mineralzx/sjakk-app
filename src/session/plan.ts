import { dueReviews, type Review } from '../adaptive/repetition.ts';
import { chooseNext, REVIEW_SHARE } from '../adaptive/selection.ts';
import { getEndgame } from '../endgames/endgames.ts';
import { COURSES, RULES_COURSE } from '../lessons/courses.ts';
import { nextLesson } from '../lessons/recommend.ts';
import type { Course, Lesson } from '../lessons/types.ts';
import { getLine } from '../openings/openings.ts';
import { choosePosition, type Position } from '../play/positions.ts';
import type { ThemeChoice } from '../puzzles/pick.ts';
import type { Puzzle } from '../puzzles/types.ts';
import type { AppData } from '../storage/index.ts';

export type SessionStep =
  | { kind: 'review'; puzzle: Puzzle }
  | { kind: 'line'; opening: string; line: string }
  /** The puzzle itself is found when the player gets there, so it follows the rating on the way. */
  | { kind: 'new'; weak: boolean; theme: ThemeChoice }
  | { kind: 'lesson'; lesson: Lesson }
  /** A basic endgame that is due, against the engine. */
  | { kind: 'endgame'; endgame: string }
  /** Plays on from a position against a bot. */
  | { kind: 'position'; position: Position }
  /** A whole game against a bot, or the rest of the one the player has going. */
  | { kind: 'game' };

const PUZZLES = 6;
const MAX_REVIEWS = 3;
/** Those who are learning the rules get lessons instead of puzzles. */
const RULES_LESSONS = 3;

const MINUTES: Record<SessionStep['kind'], number> = { review: 0.75, new: 0.75, line: 1, lesson: 3, endgame: 4, position: 5, game: 12 };

/** What there is to choose from. Only tests need something else. */
const CONTENT = { courses: COURSES, hasLine: (opening: string, line: string) => Boolean(getLine(opening, line)) };

/**
 * About 15 minutes: what is due first, then new puzzles. At the end there is
 * something to play: a position (or an endgame that is due) and a lesson one day, a whole game the next.
 */
export function planSession(
  data: Pick<AppData, 'settings' | 'ratings' | 'reviews' | 'lessons' | 'sessionDays'>, now: number, random: () => number = Math.random,
  { courses, hasLine }: typeof CONTENT = CONTENT,
): SessionStep[] {
  if (isLearningRules(data, courses)) return nextLessons(data, RULES_LESSONS, courses);

  const due = dueReviews(data.reviews, now);
  const puzzles = due.filter((review) => review.kind === 'puzzle').slice(0, MAX_REVIEWS);
  const line = due.filter((review) => review.kind === 'line').find((review) => hasLine(review.opening, review.line));
  const endgame = due.filter((review) => review.kind === 'endgame').find((review) => getEndgame(review.endgame));
  const sessions = data.sessionDays.length;
  return [
    ...puzzles.map(({ puzzle }) => ({ kind: 'review' as const, puzzle })),
    ...(line ? [{ kind: 'line' as const, opening: line.opening, line: line.line }] : []),
    ...newPuzzles(data, PUZZLES - puzzles.length, now, random),
    ...(sessions % 2
      ? [{ kind: 'game' as const }]
      : [
          endgame
            ? { kind: 'endgame' as const, endgame: endgame.endgame }
            : { kind: 'position' as const, position: choosePosition(data.ratings.bots.rating, sessions / 2) },
          ...nextLessons(data, 1, courses),
        ]),
  ];
}

function isLearningRules({ settings, lessons }: Pick<AppData, 'settings' | 'lessons'>, courses: Course[]): boolean {
  const done = new Set(lessons.map(({ id }) => id));
  const rules = courses.find(({ id }) => id === RULES_COURSE)?.lessons ?? [];
  return settings.profile?.experience === 'none' && rules.some(({ id }) => !done.has(id));
}

/**
 * Chance alone would give a lopsided mix in a session this short, so the rolls are spread evenly.
 * They are above the share for repetition, which has its own place in the session.
 */
function newPuzzles({ ratings }: Pick<AppData, 'ratings'>, count: number, now: number, random: () => number): SessionStep[] {
  const steps = Array.from({ length: count }, (_, i): SessionStep => {
    const rolls = [REVIEW_SHARE + ((1 - REVIEW_SHARE) * (i + random())) / count];
    const next = chooseNext(ratings, [], now, () => rolls.pop() ?? random());
    return { kind: 'new', weak: next.kind === 'weak', theme: next.kind === 'review' ? 'all' : next.theme };
  });
  return shuffle(steps, random);
}

function nextLessons(data: Pick<AppData, 'settings' | 'ratings' | 'lessons'>, count: number, courses: Course[]): SessionStep[] {
  const steps: SessionStep[] = [];
  let { lessons } = data;
  while (steps.length < count) {
    const lesson = nextLesson({ ...data, lessons }, courses);
    if (!lesson) break;
    steps.push({ kind: 'lesson', lesson });
    lessons = [...lessons, { id: lesson.id, time: 0, firstTry: 0, tasks: 0 }];
  }
  return steps;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Rounded to 5, because it is only an estimate. */
export function sessionMinutes(steps: SessionStep[]): number {
  const minutes = steps.reduce((sum, { kind }) => sum + MINUTES[kind], 0);
  return Math.max(5, Math.round(minutes / 5) * 5);
}

/** What comes back tomorrow, together with what is still waiting. */
export function dueTomorrow(reviews: Review[], now: number): Review[] {
  const today = new Date(now);
  return dueReviews(reviews, new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime());
}
