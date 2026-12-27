import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEVELS } from './pick.ts';
import { solutionLine } from './solver.ts';
import { THEMES } from './themes.ts';
import type { Puzzle, PuzzleIndex } from './types.ts';

const DIR = path.resolve(import.meta.dirname, '../../public/puzzles');
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(DIR, file), 'utf8'));
const index = read<PuzzleIndex>('index.json');

describe('puzzle files', () => {
  it('match the index', () => {
    expect(readdirSync(DIR).sort()).toEqual([...index.buckets.map(({ file }) => file), 'index.json'].sort());
    expect(index.total).toBeGreaterThan(19_000);
  });

  it('have puzzles on every theme at every level', () => {
    for (const level of LEVELS) {
      const buckets = index.buckets.filter(({ min, max }) => min >= level.min && max <= level.max);
      for (const { id } of THEMES) {
        const count = buckets.reduce((sum, { themes }) => sum + (themes[id] ?? 0), 0);
        expect(count, `${level.id} ${id}`).toBeGreaterThanOrEqual(15);
      }
    }
  });

  // The build script replays every puzzle with chess.js. Here a spread sample is enough.
  it.each(index.buckets)('$file has valid puzzles', ({ file, min, max, count }) => {
    const puzzles = read<Puzzle[]>(file);
    expect(puzzles).toHaveLength(count);
    expect(new Set(puzzles.map(({ id }) => id)).size).toBe(count);
    puzzles.forEach((puzzle, i) => {
      expect(puzzle.rating >= min && puzzle.rating < max).toBe(true);
      expect(puzzle.moves.length % 2).toBe(0);
      if (i % 20 !== 0) return;
      const last = solutionLine(puzzle).at(-1)!;
      if (puzzle.themes.some((theme) => theme.startsWith('mateIn'))) expect(last.move.san).toMatch(/#$/);
    });
  });
});
