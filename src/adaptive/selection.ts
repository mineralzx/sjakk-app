import type { ThemeChoice } from '../puzzles/pick.ts';
import type { Rating } from './glicko2.ts';
import { themeRating, weakestThemes, type Ratings } from './ratings.ts';
import { dueReviews, type Review } from './repetition.ts';

/** The player should solve 70–80 % of the puzzles. */
export const TARGET_SUCCESS = 0.75;

/** The puzzle rating that gives the wanted chance of success. */
export function targetPuzzleRating({ rating }: Pick<Rating, 'rating'>, success = TARGET_SUCCESS): number {
  return rating - 400 * Math.log10(success / (1 - success));
}

export type NextPuzzle =
  | { kind: 'review'; review: Extract<Review, { kind: 'puzzle' }> }
  | { kind: 'level' | 'weak'; theme: ThemeChoice; target: number };

export const REVIEW_SHARE = 0.2;
const WEAK_SHARE = 0.3;
/** Pick among this many of the weakest themes, so it does not get one-sided. */
const WEAK_THEMES = 3;

/** About 50 % at the player's level, 30 % weak themes and 20 % earlier mistakes. */
export function chooseNext(ratings: Ratings, reviews: Review[], now: number, random: () => number = Math.random): NextPuzzle {
  const roll = random();
  if (roll < REVIEW_SHARE) {
    const review = dueReviews(reviews, now).find((r) => r.kind === 'puzzle');
    if (review) return { kind: 'review', review };
  } else if (roll < REVIEW_SHARE + WEAK_SHARE) {
    const weak = weakestThemes(ratings).slice(0, WEAK_THEMES);
    const theme = weak[Math.floor(random() * weak.length)];
    if (theme) return { kind: 'weak', theme, target: targetPuzzleRating(themeRating(ratings, theme)) };
  }
  return { kind: 'level', theme: 'all', target: targetPuzzleRating(ratings.puzzles) };
}
