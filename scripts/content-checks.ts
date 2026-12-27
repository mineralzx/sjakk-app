import { Chess, type Move } from 'chess.js';
import type { Engine } from '../src/engine/engine.ts';
import { centipawns, flip, winChance, type Score } from '../src/engine/uci.ts';

const DEPTH = 14;

/** Plays the moves and returns them. Throws if one is illegal or not written as full UCI. */
export function replay(fen: string | undefined, moves: string[]): { moves: Move[]; fens: string[]; end: Chess } {
  const game = new Chess(fen);
  const fens = [game.fen()];
  const played = moves.map((uci) => {
    let move: Move;
    try {
      move = game.move(uci);
    } catch {
      throw new Error(`Illegal move ${uci} in ${game.fen()}`);
    }
    if (move.lan !== uci) throw new Error(`Write ${uci} as ${move.lan}`);
    fens.push(game.fen());
    return move;
  });
  return { moves: played, fens, end: game };
}

/** The score after a move, seen from the side that played it. */
export async function scoreAfter(engine: Engine, fen: string, move: string, depth = DEPTH): Promise<Score> {
  const game = new Chess(fen);
  game.move(move);
  if (game.isCheckmate()) return { type: 'mate', value: 1 };
  if (game.isDraw()) return { type: 'cp', value: 0 };
  const { lines } = await engine.search(game.fen(), { depth });
  return flip(lines[0]!.score);
}

export async function bestScore(engine: Engine, fen: string, depth = DEPTH): Promise<{ score: Score; move: string }> {
  const { lines } = await engine.search(fen, { depth });
  return { score: lines[0]!.score, move: lines[0]!.moves[0]! };
}

/** How much worse, in percent winning chance. */
export const chanceLoss = (best: Score, score: Score) => winChance(best) - winChance(score);

/** Percent winning chance, or more when a lot of material is lost in a position that is won or lost anyway. */
export const clearLoss = (best: Score, score: Score) =>
  Math.max(chanceLoss(best, score), (centipawns(best) - centipawns(score)) / 30);

/** The engine plays both sides until the game ends or the side to move has made `maxMoves` moves. */
export async function selfPlay(engine: Engine, fen: string, maxMoves: number, stop: (game: Chess, last: Move) => boolean): Promise<Chess> {
  const game = new Chess(fen);
  for (let ply = 0; ply < maxMoves * 2 && !game.isGameOver(); ply++) {
    const { best } = await engine.search(game.fen(), { depth: DEPTH + 2 });
    if (stop(game, game.move(best!))) break;
  }
  return game;
}
