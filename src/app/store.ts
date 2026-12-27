import { useSyncExternalStore } from 'react';
import { ratingsAfterPlacement, type Experience, type PlacementAnswer, type PlacementResult } from '../adaptive/placement.ts';
import { newRating, type Rating } from '../adaptive/glicko2.ts';
import { applyBotGame, applyPuzzleResult, type PuzzleResult } from '../adaptive/ratings.ts';
import { firstReview, lineReviewId, nextLineReview, nextReview, puzzleReviewId, type Review } from '../adaptive/repetition.ts';
import type { Puzzle } from '../puzzles/types.ts';
import type { Session } from '../session/session.ts';
import {
  EMPTY_DATA, storage, type AppData, type CurrentGame, type GameRecord, type LessonResult, type PuzzleAttempt, type Settings,
} from '../storage/index.ts';

/** The player's data in memory. Every change is shown at once and saved in the background. */
let data: AppData = EMPTY_DATA;
const listeners = new Set<() => void>();

function set(patch: Partial<AppData>) {
  data = { ...data, ...patch };
  listeners.forEach((listener) => listener());
}

function save(work: Promise<void>) {
  // Private windows and blocked site data: the app still works, but forgets.
  work.catch((error) => console.warn('Could not save', error));
}

export const getData = () => data;

export function useData(): AppData {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getData);
}

export async function loadData() {
  try {
    set(await storage.load());
  } catch (error) {
    console.warn('Could not load saved data', error);
  }
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function updateSettings(patch: Partial<Settings>) {
  set({ settings: { ...data.settings, ...patch } });
  save(storage.save('settings', data.settings));
}

function addAttempt(puzzle: Puzzle, result: PuzzleResult, source: PuzzleAttempt['source'], time = Date.now()) {
  const attempt: PuzzleAttempt = {
    id: newId(), time, puzzleId: puzzle.id, puzzleRating: puzzle.rating, themes: puzzle.themes, result, source,
    ratingAfter: Math.round(data.ratings.puzzles.rating),
  };
  set({ attempts: [...data.attempts, attempt] });
  save(storage.put('attempts', attempt));
}

function setReview(review: Review) {
  set({ reviews: [...data.reviews.filter(({ id }) => id !== review.id), review] });
  save(storage.put('reviews', review));
}

function dropReview(id: string) {
  set({ reviews: data.reviews.filter((review) => review.id !== id) });
  save(storage.remove('reviews', id));
}

/** Saves a finished puzzle: rating, history and when it should come back. */
export function recordPuzzle(puzzle: Puzzle, result: PuzzleResult, now = Date.now()) {
  const id = puzzleReviewId(puzzle.id);
  const review = data.reviews.find((r) => r.id === id);
  if (review) {
    // The player has seen the solution, so it says nothing about their level.
    const next = nextReview(review, result === 'solved', now);
    if (next) setReview({ ...review, ...next });
    else dropReview(id);
  } else {
    set({ ratings: applyPuzzleResult(data.ratings, puzzle, result) });
    save(storage.save('ratings', data.ratings));
    if (result === 'failed') setReview({ id, kind: 'puzzle', puzzle, ...firstReview(now) });
  }
  addAttempt(puzzle, result, review ? 'review' : 'training', now);
}

/** Saves how a practised opening line went. New lines come back too, not just failed ones. */
export function recordLine(opening: string, line: string, correct: boolean, now = Date.now()) {
  const id = lineReviewId(opening, line);
  const review = data.reviews.find((r) => r.id === id);
  if (review && correct && review.due > now) return; // Extra practice before it is due.
  setReview({ id, kind: 'line', opening, line, ...(review ? nextLineReview(review, correct, now) : firstReview(now)) });
}

/** Asks the browser not to delete the data when the device runs low on space. */
function keepData() {
  void navigator.storage?.persist?.().catch(() => {});
}

export function finishPlacement(experience: Experience, start: Rating, answers: PlacementAnswer[], test: PlacementResult) {
  set({ ratings: ratingsAfterPlacement(start, answers) });
  save(storage.save('ratings', data.ratings));
  answers.forEach(({ puzzle, correct }) => addAttempt(puzzle, correct ? 'solved' : 'failed', 'test'));
  updateSettings({ profile: { experience, test } });
  keepData();
}

/** For players who do not know the rules: no test, straight to the course. */
export function startAsBeginner() {
  set({ ratings: { puzzles: newRating(450), bots: newRating(350), themes: {} } });
  save(storage.save('ratings', data.ratings));
  updateSettings({ profile: { experience: 'none', test: null } });
  keepData();
}

/** The best result is kept when a lesson is repeated. */
export function recordLesson(result: Omit<LessonResult, 'time'>) {
  const before = data.lessons.find(({ id }) => id === result.id);
  const lesson = { ...result, firstTry: Math.min(result.tasks, Math.max(result.firstTry, before?.firstTry ?? 0)), time: Date.now() };
  set({ lessons: [...data.lessons.filter(({ id }) => id !== lesson.id), lesson] });
  save(storage.put('lessons', lesson));
}

export function setCurrentGame(currentGame: CurrentGame | null) {
  set({ currentGame });
  save(storage.save('currentGame', currentGame));
}

export function recordGame(game: Omit<GameRecord, 'id' | 'time' | 'ratingAfter'>): GameRecord {
  if (game.rated) {
    set({ ratings: applyBotGame(data.ratings, game.botRating, game.score) });
    save(storage.save('ratings', data.ratings));
  }
  const record: GameRecord = { ...game, id: newId(), time: Date.now(), ratingAfter: Math.round(data.ratings.bots.rating) };
  set({ games: [...data.games, record] });
  save(storage.put('games', record));
  setCurrentGame(null);
  return record;
}

export function dayKey(time = Date.now()): string {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function recordSession() {
  const today = dayKey();
  if (data.sessionDays.includes(today)) return;
  set({ sessionDays: [...data.sessionDays, today] });
  save(storage.save('sessionDays', data.sessionDays));
}

export function setSession(session: Session | null) {
  set({ session });
  save(storage.save('session', session));
}

export async function replaceData(next: AppData) {
  await storage.replaceAll(next);
  set(next);
}
