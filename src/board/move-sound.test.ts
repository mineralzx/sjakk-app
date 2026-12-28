import { Chess } from 'chess.js';
import { expect, it } from 'vitest';
import { moveSound } from './move-sound.ts';

const after = (...moves: string[]) => {
  const game = new Chess();
  moves.forEach((move) => game.move(move));
  return game.fen();
};

it.each([
  ['a quiet move', [], ['e4'], 'move'],
  ['a capture', ['e4', 'd5'], ['exd5'], 'capture'],
  ['en passant', ['e4', 'a6', 'e5', 'd5'], ['exd6'], 'capture'],
  ['castling', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], ['O-O'], 'castle'],
  ['a capture with check', ['e4', 'e5', 'Bc4', 'Nc6'], ['Bxf7+'], 'check'],
  ['mate', ['f3', 'e5', 'g4'], ['Qh4#'], 'check'],
  ['two moves at once', [], ['e4', 'e5'], null],
] as const)('%s', (_, start, moves, sound) => {
  const [before, now] = [after(...start), after(...start, ...moves)];
  expect(moveSound(before, now)).toBe(sound);
  // Stepping back is always an ordinary move.
  expect(moveSound(now, before)).toBe(sound && 'move');
});

it('hears a promotion', () => {
  expect(moveSound('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'Q7/7k/8/8/8/8/8/K7 b - - 0 1')).toBe('promote');
});

it('says nothing about another position', () => {
  expect(moveSound(after(), '8/P6k/8/8/8/8/8/K7 w - - 0 1')).toBeNull();
});
