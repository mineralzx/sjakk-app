import type { Puzzle } from '../puzzles/types.ts';

/** Days until a failed puzzle, an opening line or an endgame comes back. */
export const INTERVALS = [1, 3, 7, 21] as const;

export interface Schedule {
  /** Index in INTERVALS for the wait that is running now. */
  step: number;
  /** Timestamp, always at midnight, so tomorrow means tomorrow and not in 24 hours. */
  due: number;
}

export type Review = Schedule &
  (
    | { id: string; kind: 'puzzle'; puzzle: Puzzle }
    | { id: string; kind: 'line'; opening: string; line: string }
    | { id: string; kind: 'endgame'; endgame: string }
  );

export const puzzleReviewId = (puzzleId: string) => `puzzle:${puzzleId}`;
export const lineReviewId = (opening: string, line: string) => `line:${opening}/${line}`;
export const endgameReviewId = (endgame: string) => `endgame:${endgame}`;

export function firstReview(now: number): Schedule {
  return { step: 0, due: midnightAfter(now, INTERVALS[0]) };
}

/** The next review, or null when the last interval is passed and the player knows it. */
export function nextReview({ step }: Schedule, correct: boolean, now: number): Schedule | null {
  if (!correct) return firstReview(now);
  const days = INTERVALS[step + 1];
  return days === undefined ? null : { step: step + 1, due: midnightAfter(now, days) };
}

/** Opening lines and endgames are easy to forget, so they never leave: the last interval repeats. */
export function nextLastingReview(schedule: Schedule, correct: boolean, now: number): Schedule {
  return nextReview(schedule, correct, now) ?? { step: schedule.step, due: midnightAfter(now, INTERVALS[INTERVALS.length - 1]!) };
}

export function dueReviews<T extends Schedule>(reviews: T[], now: number): T[] {
  return reviews.filter(({ due }) => due <= now).sort((a, b) => a.due - b.due);
}

function midnightAfter(now: number, days: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}
