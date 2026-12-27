import type { ThemeChoice } from '../puzzles/pick.ts';
import type { ThemeId } from '../puzzles/themes.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { newRating, type Rating } from './glicko2.ts';
import { applyPuzzleResult, puzzleChance, type Ratings } from './ratings.ts';

export type Experience = 'none' | 'rules' | 'sometimes' | 'often';

export const PLACEMENT_LENGTH = 12;

const START: Record<Experience, number> = { none: 400, rules: 650, sometimes: 1050, often: 1500 };
/** What people say about themselves is a loose guess, so the answers must weigh more. */
const GUESS_DEVIATION = 500;
/** Puzzle ratings run higher than ratings from games. */
const PUZZLES_ABOVE_GAMES = 200;

export interface PlacementAnswer {
  puzzle: Puzzle;
  correct: boolean;
}

export interface PlacementResult {
  rating: number;
  /** Shown as ±. Covers the real level about 9 times out of 10. */
  uncertainty: number;
  strengths: ThemeId[];
  weaknesses: ThemeId[];
}

/** `knownRating` is a rating from Lichess or Chess.com that the player typed in. */
export function placementStart(experience: Experience, knownRating?: number): Rating {
  return knownRating
    ? newRating(clamp(knownRating + PUZZLES_ABOVE_GAMES, 400, 2400), 250)
    : newRating(START[experience], GUESS_DEVIATION);
}

/** The themes in the test, mixed so that one weak area does not decide the result. */
const THEME_ORDER: ThemeChoice[] = [
  'fork', 'mateIn2', 'pin', 'endgame', 'backRankMate', 'discoveredAttack',
  'mateIn1', 'capturingDefender', 'skewer', 'fork', 'mateIn2', 'endgame',
];

/** Harder after a correct answer, easier after a wrong one. */
export function placementNext(rating: Rating, answered: number): { theme: ThemeChoice; target: number } {
  // An even chance tells us the most, but the first ones are a bit easier, for a kinder start.
  const head = answered < 2 ? 100 : 0;
  return { theme: THEME_ORDER[answered % THEME_ORDER.length]!, target: rating.rating - head };
}

/**
 * The most likely level given all the answers so far. Updating one answer at a
 * time would let the first few, when we know least, count too much.
 */
export function placementEstimate(start: Rating, answers: PlacementAnswer[]): Rating {
  const slope = Math.LN10 / 400;
  const startPrecision = 1 / start.deviation ** 2;
  let rating = start.rating;
  let precision = startPrecision;
  for (let i = 0; i < 25; i++) {
    let gradient = (start.rating - rating) * startPrecision;
    precision = startPrecision;
    for (const { puzzle, correct } of answers) {
      const chance = puzzleChance({ rating }, puzzle.rating);
      gradient += slope * ((correct ? 1 : 0) - chance);
      precision += slope ** 2 * chance * (1 - chance);
    }
    rating += clamp(gradient / precision, -200, 200);
  }
  return newRating(rating, 1 / Math.sqrt(precision));
}

export function placementResult(start: Rating, answers: PlacementAnswer[]): PlacementResult {
  const rating = placementEstimate(start, answers);
  // How much better or worse than expected the player did on each theme.
  const scores = new Map<ThemeId, number>();
  for (const { puzzle, correct } of answers) {
    const surprise = (correct ? 1 : 0) - puzzleChance(rating, puzzle.rating);
    for (const theme of puzzle.themes) scores.set(theme, (scores.get(theme) ?? 0) + surprise);
  }
  const ranked = [...scores].sort(([, a], [, b]) => b - a).map(([theme]) => theme);
  return {
    rating: Math.round(clamp(rating.rating, 300, 2500) / 10) * 10,
    uncertainty: Math.max(100, Math.round((rating.deviation * 1.6) / 50) * 50),
    strengths: ranked.slice(0, 2),
    weaknesses: ranked.slice(2).slice(-2).reverse(),
  };
}

/** The ratings the player starts with after the test. */
export function ratingsAfterPlacement(start: Rating, answers: PlacementAnswer[]): Ratings {
  const puzzles = placementEstimate(start, answers);
  const base: Ratings = { puzzles, bots: newRating(Math.max(400, puzzles.rating - PUZZLES_ABOVE_GAMES), 250), themes: {} };
  const { themes } = answers.reduce(
    (ratings, { puzzle, correct }) => applyPuzzleResult(ratings, puzzle, correct ? 'solved' : 'failed'),
    base,
  );
  return { ...base, themes };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
