import { Chess } from 'chess.js';
import { expect, it } from 'vitest';
import { openingAt } from './book.ts';

const nameAfter = (moves: string) => {
  const game = new Chess();
  moves.split(' ').forEach((move) => game.move(move));
  return openingAt(game.fen())?.name;
};

it.each([
  ['e4', null],
  ['e4 e5 Nf3 Nc6', null],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italiensk'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Spansk'],
  ['e4 e5 Nc3', 'Wienerpartiet'],
  ['e4 c5', 'Siciliansk'],
  ['d4 d5', null],
  ['d4 d5 c4', 'Dronninggambit'],
  ['d4 d5 c4 e6', 'Avslått dronninggambit'],
  ['d4 d5 c4 c6', 'Slavisk'],
  ['d4 d5 Bf4', 'London'],
  ['a4', undefined],
])('%s is %s', (moves, name) => {
  expect(nameAfter(moves)).toBe(name);
});
