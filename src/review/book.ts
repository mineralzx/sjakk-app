import { Chess } from 'chess.js';
import { OPENINGS } from '../openings/openings.ts';

/** The position without the move counters, so the move order does not matter. */
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

let book: Map<string, string> | null = null;

/** The name of the opening, when the position is in one of the lines the app teaches. */
export function openingAt(fen: string): string | undefined {
  if (!book) {
    book = new Map();
    for (const { name, lines } of OPENINGS) {
      for (const { moves } of lines) {
        const game = new Chess();
        for (const { move } of moves) {
          game.move(move);
          if (!book.has(key(game.fen()))) book.set(key(game.fen()), name);
        }
      }
    }
  }
  return book.get(key(fen));
}
