import type { Chess } from 'chess.js';

export interface GameEnd {
  winner: 'w' | 'b' | null;
  reason: string;
}

/** How the game ended, or null while it is still going. */
export function gameEnd(game: Chess): GameEnd | null {
  if (game.isCheckmate()) return { winner: game.turn() === 'w' ? 'b' : 'w', reason: 'Matt' };
  if (game.isStalemate()) return { winner: null, reason: 'Patt' };
  if (game.isInsufficientMaterial()) return { winner: null, reason: 'For få brikker til å sette matt' };
  if (game.isThreefoldRepetition()) return { winner: null, reason: 'Samme stilling tre ganger' };
  if (game.isDrawByFiftyMoves()) return { winner: null, reason: '50 trekk uten slag eller bondetrekk' };
  return null;
}

export const scoreFor = ({ winner }: GameEnd, color: 'w' | 'b'): 0 | 0.5 | 1 =>
  winner === null ? 0.5 : winner === color ? 1 : 0;

/** "Du vant mot Nora. Matt." */
export const resultText = ({ score, reason }: { score: 0 | 0.5 | 1; reason: string }, bot: string) =>
  `${{ 1: 'Du vant', 0.5: 'Remis', 0: 'Du tapte' }[score]} mot ${bot}. ${reason}.`;

export const RESULT_TITLES = { 1: 'Du vant!', 0.5: 'Remis', 0: 'Du tapte' } as const;
