import { norwegianSan } from '../board/notation.ts';
import { getOpening } from '../openings/openings.ts';
import type { OpeningLine } from '../openings/types.ts';
import { replay } from './bot-move.ts';

/** An opening to practise in a game: one line, or any of them. */
export interface OpeningPractice {
  opening: string;
  line: string | null;
}

const linesOf = ({ opening, line }: OpeningPractice): OpeningLine[] =>
  getOpening(opening)?.lines.filter(({ id }) => !line || id === line) ?? [];

/** The lines that start with these moves, and go on after them. */
const linesAfter = (practice: OpeningPractice, moves: string[]): OpeningLine[] =>
  linesOf(practice).filter((line) => line.moves.length > moves.length && moves.every((move, i) => line.moves[i]!.move === move));

/** The next move in one of the lines, or null when the game has left them. */
export function practiceMove(practice: OpeningPractice, moves: string[], random: () => number = Math.random): string | null {
  const lines = linesAfter(practice, moves);
  return lines[Math.floor(random() * lines.length)]?.moves[moves.length]!.move ?? null;
}

export type PracticeStatus =
  | { kind: 'following' }
  /** A whole line has been played, `ago` moves ago. */
  | { kind: 'finished'; ago: number }
  /** Somebody played something else. `expected` is the move in the line. */
  | { kind: 'left'; ago: number; by: 'w' | 'b'; expected: string };

export function practiceStatus(practice: OpeningPractice, moves: string[]): PracticeStatus {
  for (let ply = 0; ply <= moves.length; ply++) {
    const before = moves.slice(0, ply);
    const lines = linesAfter(practice, before);
    if (!lines.length) return { kind: 'finished', ago: moves.length - ply };
    if (ply === moves.length || lines.some((line) => line.moves[ply]!.move === moves[ply])) continue;
    const expected = replay({ moves: before }).move(lines[0]!.moves[ply]!.move);
    return { kind: 'left', ago: moves.length - ply - 1, by: expected.color, expected: norwegianSan(expected.san) };
  }
  return { kind: 'following' };
}
