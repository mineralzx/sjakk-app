import type { Chess } from 'chess.js';
import type { ImportedGame } from '../storage/index.ts';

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

/** "Du vant mot Nora". Without a score the game is not finished. */
export const resultAgainst = (score: 0 | 0.5 | 1 | null, opponent: string) =>
  `${score === null ? 'Parti' : { 1: 'Du vant', 0.5: 'Remis', 0: 'Du tapte' }[score]} mot ${opponent}`;

/** "Du vant mot Nora. Matt." */
export const resultText = ({ score, reason }: { score: 0 | 0.5 | 1; reason: string }, bot: string) => `${resultAgainst(score, bot)}. ${reason}.`;

/** The result of a pasted game, seen from the player. Null when it is not finished. */
export function importedScore({ result, color }: Pick<ImportedGame, 'result' | 'color'>): 0 | 0.5 | 1 | null {
  if (!result) return null;
  return result === '1/2-1/2' ? 0.5 : (result === '1-0') === (color === 'w') ? 1 : 0;
}

export const importedTitle = (game: ImportedGame) => resultAgainst(importedScore(game), game.color === 'w' ? game.black : game.white);

export const RESULT_TITLES = { 1: 'Du vant!', 0.5: 'Remis', 0: 'Du tapte' } as const;
