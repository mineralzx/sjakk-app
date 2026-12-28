import { Chess } from 'chess.js';
import { OPENINGS } from '../openings/openings.ts';

/** The position without the move counters, so the move order does not matter. */
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/** For every position in the lines: how large a share of an opening's lines go through it. */
let book: Map<string, Map<string, number>> | null = null;

function readBook() {
  const positions = new Map<string, Map<string, number>>();
  for (const { name, lines } of OPENINGS) {
    for (const { moves } of lines) {
      const game = new Chess();
      for (const { move } of moves) {
        game.move(move);
        const shares = positions.get(key(game.fen())) ?? new Map<string, number>();
        shares.set(name, (shares.get(name) ?? 0) + 1 / lines.length);
        positions.set(key(game.fen()), shares);
      }
    }
  }
  return positions;
}

/**
 * The opening, when the position is in one of the lines the app teaches. The name is the opening the position says the most
 * about, and null when it could still become several of them, like after 1.e4.
 */
export function openingAt(fen: string): { name: string | null } | undefined {
  book ??= readBook();
  const shares = book.get(key(fen));
  if (!shares) return undefined;
  const [first, second] = [...shares].sort((a, b) => b[1] - a[1]);
  return { name: second && first![1] - second[1] < 0.01 ? null : first![0] };
}
