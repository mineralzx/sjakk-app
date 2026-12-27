import { bucketsByDistance, pickPuzzle, type ThemeChoice } from './pick.ts';
import type { Puzzle, PuzzleIndex } from './types.ts';

const cache = new Map<string, Promise<unknown>>();

/** Loads a file from public/puzzles once. A failed load is not remembered, so it can be retried. */
function loadJson<T>(file: string): Promise<T> {
  let pending = cache.get(file);
  if (!pending) {
    pending = fetch(`${import.meta.env.BASE_URL}puzzles/${file}`).then((response) => {
      if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
      return response.json();
    });
    pending.catch(() => cache.delete(file));
    cache.set(file, pending);
  }
  return pending as Promise<T>;
}

/** Finds a puzzle near the wanted rating, loading only the files that are needed. */
export async function findPuzzle(target: number, theme: ThemeChoice, recentIds: Iterable<string>): Promise<Puzzle> {
  const index = await loadJson<PuzzleIndex>('index.json');
  const files = bucketsByDistance(index.buckets, target, theme);
  const recent = new Set(recentIds);
  for (const { file } of files) {
    const puzzle = pickPuzzle(await loadJson<Puzzle[]>(file), target, theme, recent);
    if (puzzle) return puzzle;
  }
  // Everything was seen recently: repeat rather than stop.
  const fallback = files[0] && pickPuzzle(await loadJson<Puzzle[]>(files[0].file), target, theme, new Set());
  if (!fallback) throw new Error(`No puzzles for ${theme}`);
  return fallback;
}
