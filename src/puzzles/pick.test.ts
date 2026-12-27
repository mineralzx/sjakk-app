import { describe, expect, it } from 'vitest';
import { bucketsByDistance, pickPuzzle } from './pick.ts';
import type { Puzzle, PuzzleBucket } from './types.ts';

const puzzle = (id: string, rating: number, themes: Puzzle['themes'] = ['fork']): Puzzle => ({ id, fen: '', moves: [], rating, themes });
const bucket = (min: number, themes: PuzzleBucket['themes']): PuzzleBucket => ({
  min, max: min + 100, file: `${min}.json`, count: 1, themes,
});

describe('bucketsByDistance', () => {
  const buckets = [bucket(400, { fork: 1 }), bucket(700, { fork: 1 }), bucket(800, { fork: 1, pin: 1 }), bucket(1200, { pin: 1 })];

  it('starts with the file that has the wanted rating', () => {
    expect(bucketsByDistance(buckets, 790, 'all').map((b) => b.min)).toEqual([700, 800, 400, 1200]);
  });

  it('skips files without the theme', () => {
    expect(bucketsByDistance(buckets, 790, 'pin').map((b) => b.min)).toEqual([800, 1200]);
  });

  it('still works outside the range of the files', () => {
    expect(bucketsByDistance(buckets, 100, 'all')[0]!.min).toBe(400);
    expect(bucketsByDistance(buckets, 2900, 'all')[0]!.min).toBe(1200);
  });
});

describe('pickPuzzle', () => {
  const puzzles = [puzzle('a', 900), puzzle('b', 905, ['pin']), puzzle('c', 990)];

  it('respects the theme and skips recent puzzles', () => {
    expect(pickPuzzle(puzzles, 900, 'pin', new Set())?.id).toBe('b');
    expect(pickPuzzle(puzzles, 900, 'fork', new Set(['a']))?.id).toBe('c');
    expect(pickPuzzle(puzzles, 900, 'fork', new Set(['a', 'c']))).toBeNull();
  });

  it('prefers puzzles close to the wanted rating', () => {
    const many = Array.from({ length: 100 }, (_, i) => puzzle(`p${i}`, 900 + i));
    for (const roll of [0, 0.5, 0.999]) {
      expect(pickPuzzle(many, 900, 'all', new Set(), () => roll)!.rating).toBeLessThan(930);
    }
  });
});
