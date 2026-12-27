import { useSyncExternalStore } from 'react';
import { themeRating, type PuzzleResult } from '../adaptive/ratings.ts';
import { lineReviewId } from '../adaptive/repetition.ts';
import { targetPuzzleRating } from '../adaptive/selection.ts';
import { dayKey, getData, recordPuzzle, recordSession } from '../app/store.ts';
import { findPuzzle } from '../puzzles/load.ts';
import type { ThemeChoice } from '../puzzles/pick.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { planSession, type SessionStep } from './plan.ts';

export interface PuzzleDone {
  puzzle: Puzzle;
  result: PuzzleResult;
  /** Change in rating. */
  difference: number;
}

export interface Session {
  day: string;
  startedAt: number;
  steps: SessionStep[];
  /** The step the player is on. After the last one, the session is finished. */
  index: number;
  /** The puzzle in this step. Null while it loads, and in steps without a puzzle. */
  puzzle: Puzzle | null;
  failed: boolean;
  /** By step. Steps without a puzzle, and those skipped, have none. */
  puzzles: Record<number, PuzzleDone>;
  skipped: number[];
  /** In steps with a bot, from when the player starts. The moves are only for positions: a whole game is saved by the store. */
  play: { moves: string[]; over: boolean } | null;
}

/** Kept outside React, so the player can look around in the app and come back to the same step. */
let session: Session | null = null;
const listeners = new Set<() => void>();

function set(next: Session | null) {
  session = next;
  listeners.forEach((listener) => listener());
}

export function useSession(): Session | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => session);
}

export const isFinished = ({ index, steps }: Session) => index >= steps.length;

/** The session the player has started today and can continue. */
export const isOpen = (current: Session | null): current is Session =>
  current !== null && current.day === dayKey() && !isFinished(current);

/** Continues today's session, or plans a new one. */
export function openSession() {
  if (!isOpen(session)) {
    const now = Date.now();
    set({ day: dayKey(now), startedAt: now, steps: planSession(getData(), now), index: 0, puzzle: null, failed: false, puzzles: {}, skipped: [], play: null });
    void goTo(0);
  } else if (isStepDone(session)) {
    void nextStep();
  }
}

/** For when the saved data is replaced. */
export function dropSession() {
  requests++;
  set(null);
}

/** The player may leave after the result is saved, but before pressing the button that goes on. */
function isStepDone({ steps, index, puzzles, startedAt }: Session): boolean {
  const step = steps[index]!;
  const { lessons, reviews, games } = getData();
  if (step.kind === 'lesson') return lessons.some(({ id, time }) => id === step.lesson.id && time >= startedAt);
  if (step.kind === 'line') return !reviews.some(({ id, due }) => id === lineReviewId(step.opening, step.line) && due <= Date.now());
  if (step.kind === 'game') return games.some(({ time }) => time >= startedAt);
  if (step.kind === 'position') return false; // The review is still there.
  return index in puzzles;
}

export const nextStep = () => goTo(session!.index + 1);
export const retry = () => goTo(session!.index);

/** When the player has no time for the game or the position. */
export function skipStep() {
  const { skipped, index } = session!;
  set({ ...session!, skipped: [...skipped, index] });
  return nextStep();
}

/** The player starts to play, makes a move, or is done with the position. */
export function setPlay(play: Session['play']) {
  set({ ...session!, play });
}

/** When the puzzles cannot be loaded: go on with what does not need them. */
export function skipNewPuzzles() {
  const { steps, index, puzzles, skipped } = session!;
  const rest = steps.findIndex((step, i) => i > index && step.kind !== 'new');
  const next = rest === -1 ? steps.length : rest;
  const missed = steps.flatMap((_, i) => (i >= index && i < next && !(i in puzzles) ? [i] : []));
  set({ ...session!, skipped: [...skipped, ...missed] });
  return goTo(next);
}

/** Only the last request counts, when the player does something else while a puzzle loads. */
let requests = 0;

async function goTo(index: number) {
  const { steps, skipped } = session!;
  const step = steps[index];
  const request = ++requests;
  const show = (patch: Partial<Session> = {}) => {
    if (session && request === requests) set({ ...session, index, puzzle: null, failed: false, play: null, ...patch });
  };
  if (step?.kind === 'new') {
    try {
      show({ puzzle: await findNew(step.theme) });
    } catch (error) {
      console.error(error);
      show({ failed: true });
    }
    return;
  }
  if (!step && steps.some((_, i) => !skipped.includes(i))) recordSession();
  show(step?.kind === 'review' ? { puzzle: step.puzzle } : {});
}

const RECENT = 1000;

function findNew(theme: ThemeChoice): Promise<Puzzle> {
  const { ratings, attempts, reviews } = getData();
  const seen = [...attempts.slice(-RECENT).map(({ puzzleId }) => puzzleId), ...reviews.flatMap((r) => (r.kind === 'puzzle' ? [r.puzzle.id] : []))];
  return findPuzzle(targetPuzzleRating(theme === 'all' ? ratings.puzzles : themeRating(ratings, theme)), theme, seen);
}

/** Saves the result of the puzzle in this step. */
export function savePuzzle(result: PuzzleResult) {
  const { puzzle, puzzles, index } = session!;
  if (!puzzle || index in puzzles) return;
  const rating = () => Math.round(getData().ratings.puzzles.rating);
  const before = rating();
  recordPuzzle(puzzle, result);
  set({ ...session!, puzzles: { ...puzzles, [index]: { puzzle, result, difference: rating() - before } } });
}
