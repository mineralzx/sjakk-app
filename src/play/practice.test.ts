import { describe, expect, it } from 'vitest';
import { OPENINGS } from '../openings/openings.ts';
import { practiceMove, practiceStatus } from './practice.ts';

const opening = OPENINGS.find(({ id }) => id === 'italiensk')!;
const line = opening.lines[0]!;
const moves = line.moves.map(({ move }) => move);
const oneLine = { opening: opening.id, line: line.id };

describe('practice', () => {
  it('follows one line to the end', () => {
    expect(moves.map((_, ply) => practiceMove(oneLine, moves.slice(0, ply)))).toEqual(moves);
    expect(practiceMove(oneLine, moves)).toBeNull();
    expect(practiceStatus(oneLine, moves.slice(0, 5))).toEqual({ kind: 'following' });
    expect(practiceStatus(oneLine, moves)).toEqual({ kind: 'finished', ago: 0 });
    expect(practiceStatus(oneLine, [...moves, 'a7a6'])).toMatchObject({ kind: 'finished', ago: 1 });
  });

  it('can end up in every line of an opening', () => {
    const any = { opening: opening.id, line: null };
    const reached = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const played: string[] = [];
      for (let next; (next = practiceMove(any, played)); ) played.push(next);
      reached.add(played.join());
      expect(practiceStatus(any, played).kind).toBe('finished');
    }
    expect(reached.size).toBeGreaterThanOrEqual(opening.lines.length - 1); // One line can be the start of another.
  });

  it('tells who left the line, and what the line says', () => {
    expect(practiceStatus(oneLine, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'a2a3'])).toEqual({ kind: 'left', ago: 0, by: 'w', expected: 'Lc4' });
    expect(practiceStatus(oneLine, ['e2e4', 'c7c5', 'g1f3'])).toEqual({ kind: 'left', ago: 1, by: 'b', expected: 'e5' });
    expect(practiceMove(oneLine, ['e2e4', 'c7c5'])).toBeNull();
  });

  it('knows no unknown opening', () => {
    expect(practiceMove({ opening: 'borte', line: null }, [])).toBeNull();
  });
});
