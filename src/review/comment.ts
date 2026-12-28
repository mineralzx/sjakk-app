import { Chess } from 'chess.js';
import { norwegianSan } from '../board/notation.ts';
import type { ReviewedMove } from './analyse.ts';
import { isError, VERDICTS } from './verdict.ts';

/** "12." for White and "12…" for Black. */
export function moveNumber({ fen }: Pick<ReviewedMove, 'fen'>): string {
  const [, turn, , , , number] = fen.split(' ');
  return `${number}${turn === 'w' ? '.' : '…'}`;
}

export const moveName = (move: ReviewedMove) => `${moveNumber(move)} ${norwegianSan(move.san)}`;

/** The engine's choice in ordinary notation, when it is another move. */
export function betterMove({ fen, move, best }: ReviewedMove): string | null {
  return best[0] && best[0] !== move ? norwegianSan(new Chess(fen).move(best[0]).san) : null;
}

export const verdictName = ({ verdict }: Pick<ReviewedMove, 'verdict'>) => VERDICTS.find(({ id }) => id === verdict)!.name;

/** What there is to say about a move. `player` is the name of the bot, or null for the player. */
export function comment(move: ReviewedMove, player: string | null): string {
  const better = betterMove(move);
  const loss = move.chanceBefore - move.chanceAfter;
  if (isError(move.verdict) && better?.endsWith('#')) return `${better} var matt.`;
  if (isError(move.verdict)) return `${better} var ${move.verdict === 'inaccuracy' ? 'litt ' : ''}bedre.`;
  switch (move.verdict) {
    case 'brilliant': return `${player ? `${player} ga fra seg` : 'Du ga fra deg'} materiale, og det var helt riktig.`;
    case 'great': return 'Det eneste gode trekket. Alle andre var klart dårligere.';
    case 'book': return move.opening ? `Kjent åpningsteori: ${move.opening}.` : 'Kjent åpningsteori.';
    case 'best': return 'Stockfish ville spilt det samme.';
    default: return better && loss >= 1 ? `Et godt trekk. Stockfish liker ${better} enda litt bedre.` : 'Et godt trekk, like bra som valget til Stockfish.';
  }
}

/** The player's chance of winning in percent, before the first move and after each one. */
export function winChances(moves: ReviewedMove[], color: 'w' | 'b'): number[] {
  const seen = (move: ReviewedMove, chance: number) => (move.color === color ? chance : 100 - chance);
  return moves.length ? [seen(moves[0]!, moves[0]!.chanceBefore), ...moves.map((move) => seen(move, move.chanceAfter))] : [];
}
