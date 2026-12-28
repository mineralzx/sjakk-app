import { Chess } from 'chess.js';
import type { Sound } from '../app/sound.ts';

/** The pieces and whose turn it is. */
const key = (fen: string) => fen.split(' ').slice(0, 2).join(' ');

const moveBetween = (before: string, after: string) =>
  new Chess(before).moves({ verbose: true }).find((move) => key(move.after) === key(after));

/** What a change on the board sounds like. Null when it is not one move, forwards or backwards. */
export function moveSound(before: string, after: string): Sound | null {
  const move = moveBetween(before, after);
  if (!move) return moveBetween(after, before) ? 'move' : null;
  if (/[+#]/.test(move.san)) return 'check';
  if (move.promotion) return 'promote';
  if (move.captured) return 'capture';
  return move.isKingsideCastle() || move.isQueensideCastle() ? 'castle' : 'move';
}
