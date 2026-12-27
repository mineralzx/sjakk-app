import { describe, expect, it } from 'vitest';
import { bucketsFor, getLevel, pickPuzzle } from './pick.ts';
import type { Puzzle, PuzzleBucket } from './types.ts';

const puzzle = (id: string, themes: Puzzle['themes']): Puzzle => ({ id, fen: '', moves: [], rating: 900, themes });
const bucket = (min: number, themes: PuzzleBucket['themes']): PuzzleBucket => ({
  min, max: min + 100, file: `${min}.json`, count: 1, themes,
});

describe('bucketsFor', () => {
  const buckets = [bucket(700, { fork: 1 }), bucket(800, { fork: 1 }), bucket(1100, { pin: 1 }), bucket(1200, { fork: 1 })];

  it('stays inside the level', () => {
    const mins = bucketsFor(buckets, getLevel('easy'), 'all').map((b) => b.min);
    expect(mins.sort((a, b) => a - b)).toEqual([800, 1100]);
  });

  it('skips files without the theme', () => {
    expect(bucketsFor(buckets, getLevel('easy'), 'pin').map((b) => b.min)).toEqual([1100]);
  });
});

describe('pickPuzzle', () => {
  const puzzles = [puzzle('a', ['fork']), puzzle('b', ['pin']), puzzle('c', ['fork'])];

  it('respects the theme', () => {
    expect(pickPuzzle(puzzles, 'pin', new Set())?.id).toBe('b');
  });

  it('skips recent puzzles', () => {
    expect(pickPuzzle(puzzles, 'fork', new Set(['a']))?.id).toBe('c');
    expect(pickPuzzle(puzzles, 'fork', new Set(['a', 'c']))).toBeNull();
  });
});
