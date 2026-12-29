import { themeRating, type PuzzleResult } from '../adaptive/ratings.ts';
import { endgameReviewId, lineReviewId } from '../adaptive/repetition.ts';
import { targetPuzzleRating } from '../adaptive/selection.ts';
import { play } from '../app/sound.ts';
import { dayKey, getData, recordPuzzle, recordSession, setSession, useData } from '../app/store.ts';
import { findPuzzle } from '../puzzles/load.ts';
import type { ThemeChoice } from '../puzzles/pick.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { seenPuzzles } from '../puzzles/useTraining.ts';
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

export const useSession = (): Session | null => useData().session;

export const isFinished = ({ index, steps }: Session) => index >= steps.length;

/** A session started late in the evening is still the same one after midnight. */
const LONGEST = 4 * 60 * 60 * 1000;

/** The session the player has started and can continue. */
export const isOpen = (session: Session | null): session is Session =>
  session !== null && !isFinished(session) && (session.day === dayKey() || Date.now() - session.startedAt < LONGEST);

/** Continues the session, or plans a new one. */
export function openSession() {
  const { session } = getData();
  if (!isOpen(session)) {
    const now = Date.now();
    setSession({
      day: dayKey(now), startedAt: now, steps: planSession(getData(), now), index: 0,
      puzzle: null, failed: false, puzzles: {}, skipped: [], play: null,
    });
    void goTo(0);
  } else if (isStepDone(session)) {
    void nextStep();
  } else if (session.steps[session.index]!.kind === 'new' && !session.puzzle) {
    void retry(); // The app was closed while the puzzle loaded, or there was no connection.
  }
}

/** For when the saved data is replaced. */
export function dropSession() {
  requests++;
  setSession(null);
}

/** The player may leave after the result is saved, but before pressing the button that goes on. */
function isStepDone({ steps, index, puzzles, startedAt }: Session): boolean {
  const step = steps[index]!;
  const { lessons, reviews, games } = getData();
  if (step.kind === 'lesson') return lessons.some(({ id, time }) => id === step.lesson.id && time >= startedAt);
  const isDue = (reviewId: string) => reviews.some(({ id, due }) => id === reviewId && due <= Date.now());
  if (step.kind === 'line') return !isDue(lineReviewId(step.opening, step.line));
  if (step.kind === 'endgame') return !isDue(endgameReviewId(step.endgame));
  if (step.kind === 'game') return games.some(({ time }) => time >= startedAt);
  if (step.kind === 'position') return false; // The review is still there.
  return index in puzzles;
}

const current = () => getData().session!;

export const nextStep = () => goTo(current().index + 1);
export const retry = () => goTo(current().index);

/** When the player has no time for the game or the position. */
export function skipStep() {
  const session = current();
  setSession({ ...session, skipped: [...session.skipped, session.index] });
  return nextStep();
}

/** The player starts to play, makes a move, or is done with the position. */
export function setPlay(play: Session['play']) {
  setSession({ ...current(), play });
}

/** When the puzzles cannot be loaded: go on with what does not need them. */
export function skipNewPuzzles() {
  const session = current();
  const { steps, index, puzzles, skipped } = session;
  const rest = steps.findIndex((step, i) => i > index && step.kind !== 'new');
  const next = rest === -1 ? steps.length : rest;
  const missed = steps.flatMap((_, i) => (i >= index && i < next && !(i in puzzles) ? [i] : []));
  setSession({ ...session, skipped: [...skipped, ...missed] });
  return goTo(next);
}

/** Only the last request counts, when the player does something else while a puzzle loads. */
let requests = 0;

async function goTo(index: number) {
  const { steps, skipped } = current();
  const step = steps[index];
  const request = ++requests;
  const show = (patch: Partial<Session> = {}) => {
    const { session } = getData();
    if (session && request === requests) setSession({ ...session, index, puzzle: null, failed: false, play: null, ...patch });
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
  if (!step && steps.some((_, i) => !skipped.includes(i))) {
    recordSession(current().day);
    play('done');
  }
  show(step?.kind === 'review' ? { puzzle: step.puzzle } : {});
}

function findNew(theme: ThemeChoice): Promise<Puzzle> {
  const { ratings } = getData();
  return findPuzzle(targetPuzzleRating(theme === 'all' ? ratings.puzzles : themeRating(ratings, theme)), theme, seenPuzzles());
}

/** Saves the result of the puzzle in this step. */
export function savePuzzle(result: PuzzleResult) {
  const { puzzle, puzzles, index } = current();
  if (!puzzle || index in puzzles) return;
  const rating = () => Math.round(getData().ratings.puzzles.rating);
  const before = rating();
  recordPuzzle(puzzle, result);
  setSession({ ...current(), puzzles: { ...puzzles, [index]: { puzzle, result, difference: rating() - before } } });
}
