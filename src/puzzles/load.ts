import { bucketsFor, getLevel, pickPuzzle, type LevelId, type ThemeChoice } from './pick.ts';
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

/** Finds the next puzzle, loading only the files that are needed. */
export async function nextPuzzle(level: LevelId, theme: ThemeChoice, recentIds: string[]): Promise<Puzzle | null> {
  const index = await loadJson<PuzzleIndex>('index.json');
  const files = bucketsFor(index.buckets, getLevel(level), theme);
  const recent = new Set(recentIds);
  for (const { file } of files) {
    const puzzle = pickPuzzle(await loadJson<Puzzle[]>(file), theme, recent);
    if (puzzle) return puzzle;
  }
  // Everything here was seen recently: allow repeats rather than stopping.
  return files[0] ? pickPuzzle(await loadJson<Puzzle[]>(files[0].file), theme, new Set()) : null;
}
