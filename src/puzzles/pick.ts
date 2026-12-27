import type { ThemeId } from './themes.ts';
import type { Puzzle, PuzzleBucket } from './types.ts';

export const LEVELS = [
  { id: 'beginner', name: 'Nybegynner', min: 400, max: 800 },
  { id: 'easy', name: 'Lett', min: 800, max: 1200 },
  { id: 'medium', name: 'Middels', min: 1200, max: 1600 },
  { id: 'hard', name: 'Vanskelig', min: 1600, max: 2000 },
  { id: 'expert', name: 'Svært vanskelig', min: 2000, max: 2400 },
] as const;

export type Level = (typeof LEVELS)[number];
export type LevelId = Level['id'];
export type ThemeChoice = ThemeId | 'all';

export function getLevel(id: LevelId): Level {
  return LEVELS.find((level) => level.id === id)!;
}

/** The files to try for a level and theme, in random order. */
export function bucketsFor(
  buckets: PuzzleBucket[],
  level: Level,
  theme: ThemeChoice,
  random: () => number = Math.random,
): PuzzleBucket[] {
  return shuffle(
    buckets.filter(
      (bucket) => bucket.min >= level.min && bucket.max <= level.max && (theme === 'all' || (bucket.themes[theme] ?? 0) > 0),
    ),
    random,
  );
}

/** A random puzzle on the theme, but not one the player saw recently. */
export function pickPuzzle(
  puzzles: Puzzle[],
  theme: ThemeChoice,
  recentIds: ReadonlySet<string>,
  random: () => number = Math.random,
): Puzzle | null {
  const fresh = puzzles.filter((p) => (theme === 'all' || p.themes.includes(theme)) && !recentIds.has(p.id));
  return fresh[Math.floor(random() * fresh.length)] ?? null;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
