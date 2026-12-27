import type { ThemeId } from './themes.ts';
import type { Puzzle, PuzzleBucket } from './types.ts';

export type ThemeChoice = ThemeId | 'all';

/** The files to look in, those closest to the wanted rating first. */
export function bucketsByDistance(buckets: PuzzleBucket[], target: number, theme: ThemeChoice): PuzzleBucket[] {
  const distance = ({ min, max }: PuzzleBucket) => Math.max(0, min - target, target - max);
  const middle = ({ min, max }: PuzzleBucket) => Math.abs((min + max) / 2 - target);
  return buckets
    .filter((bucket) => theme === 'all' || (bucket.themes[theme] ?? 0) > 0)
    .sort((a, b) => distance(a) - distance(b) || middle(a) - middle(b));
}

const CHOICES = 25;

/** A random puzzle among those closest to the wanted rating, but not one the player saw recently. */
export function pickPuzzle(
  puzzles: Puzzle[],
  target: number,
  theme: ThemeChoice,
  recentIds: ReadonlySet<string>,
  random: () => number = Math.random,
): Puzzle | null {
  const closest = puzzles
    .filter((p) => (theme === 'all' || p.themes.includes(theme)) && !recentIds.has(p.id))
    .sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target))
    .slice(0, CHOICES);
  return closest[Math.floor(random() * closest.length)] ?? null;
}
