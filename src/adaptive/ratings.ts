import type { ThemeId } from '../puzzles/themes.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { expectedScore, newRating, updateRating, type Rating } from './glicko2.ts';

export interface Ratings {
  /** All puzzles together. This is the player's level in the app. */
  puzzles: Rating;
  /** Games against bots. */
  bots: Rating;
  themes: Partial<Record<ThemeId, Rating>>;
}

export type PuzzleResult = 'solved' | 'solvedWithHint' | 'failed';

/** Lichess puzzles in our selection have a deviation of at most 90. */
export const PUZZLE_DEVIATION = 80;
const NEW_THEME_DEVIATION = 180;

export const START_RATINGS: Ratings = { puzzles: newRating(800), bots: newRating(600), themes: {} };

/** A theme starts at the player's overall level, but less certain. */
export function themeRating(ratings: Ratings, theme: ThemeId): Rating {
  return (
    ratings.themes[theme] ??
    newRating(ratings.puzzles.rating, Math.max(ratings.puzzles.deviation, NEW_THEME_DEVIATION))
  );
}

/** A puzzle counts as one game against an opponent with the puzzle's rating. Using a hint gives no change. */
export function applyPuzzleResult(ratings: Ratings, puzzle: Puzzle, result: PuzzleResult): Ratings {
  if (result === 'solvedWithHint') return ratings;
  const games = [{ opponent: { rating: puzzle.rating, deviation: PUZZLE_DEVIATION }, score: result === 'solved' ? 1 : 0 }];
  const themes = { ...ratings.themes };
  for (const theme of puzzle.themes) themes[theme] = updateRating(themeRating(ratings, theme), games);
  return { ...ratings, puzzles: updateRating(ratings.puzzles, games), themes };
}

export function applyBotGame(ratings: Ratings, botRating: number, score: 0 | 0.5 | 1): Ratings {
  return { ...ratings, bots: updateRating(ratings.bots, [{ opponent: { rating: botRating, deviation: 100 }, score }]) };
}

export function puzzleChance(rating: Pick<Rating, 'rating'>, puzzleRating: number): number {
  return expectedScore(rating, { rating: puzzleRating, deviation: PUZZLE_DEVIATION });
}

/** Themes the player has tried, weakest first, measured against the overall level. */
export function weakestThemes(ratings: Ratings): ThemeId[] {
  return (Object.entries(ratings.themes) as [ThemeId, Rating][])
    .sort(([, a], [, b]) => a.rating - b.rating)
    .map(([theme]) => theme);
}
