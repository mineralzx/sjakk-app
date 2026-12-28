import { Chess, type Move } from 'chess.js';
import { expect } from 'vitest';
import type { Engine } from '../src/engine/engine.ts';
import type { PlayTask } from '../src/lessons/types.ts';
import { centipawns, flip, winChance, type EngineLine, type Score } from '../src/engine/uci.ts';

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

const searches = new WeakMap<Engine, Map<string, Promise<EngineLine>>>();

/** The best line. Remembered, because the lines of an opening go through many of the same positions. */
function bestLine(engine: Engine, fen: string, depth: number): Promise<EngineLine> {
  const done = searches.get(engine) ?? new Map<string, Promise<EngineLine>>();
  searches.set(engine, done);
  const key = `${depth} ${fen}`;
  const line = done.get(key) ?? engine.search(fen, { depth }).then(({ lines }) => lines[0]!);
  done.set(key, line);
  return line;
}

/** The score after a move, seen from the side that played it. */
export async function scoreAfter(engine: Engine, fen: string, move: string, depth = DEPTH): Promise<Score> {
  const game = new Chess(fen);
  game.move(move);
  if (game.isCheckmate()) return { type: 'mate', value: 1 };
  if (game.isDraw()) return { type: 'cp', value: 0 };
  return flip((await bestLine(engine, game.fen(), depth)).score);
}

export async function bestScore(engine: Engine, fen: string, depth = DEPTH): Promise<{ score: Score; move: string }> {
  const { score, moves } = await bestLine(engine, fen, depth);
  return { score, move: moves[0]! };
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

/** The task must be possible: the engine plays both sides, and the player gets there in time. */
export async function checkPlay(engine: Engine, { fen, goal, maxMoves }: PlayTask) {
  const player = fen.split(' ')[1];
  const { score } = await bestScore(engine, fen, 18);
  if (goal === 'draw') {
    expect(Math.abs(winChance(score) - 50), 'must be a draw').toBeLessThanOrEqual(15);
    const end = await selfPlay(engine, fen, maxMoves, () => false);
    expect(end.isCheckmate(), 'the player must be able to hold').toBe(false);
    return;
  }
  expect(winChance(score), 'must be won').toBeGreaterThanOrEqual(85);
  if (goal === 'mate') {
    const end = await selfPlay(engine, fen, maxMoves, () => false);
    expect(end.isCheckmate() && end.turn() !== player, `the engine must mate within ${maxMoves} moves`).toBe(true);
    return;
  }
  let promoted = false;
  await selfPlay(engine, fen, maxMoves, (game, move) => {
    if (move.color !== player || !move.promotion) return false;
    promoted = !game.moves({ verbose: true }).some(({ to }) => to === move.to);
    return promoted;
  });
  expect(promoted, `the engine must promote within ${maxMoves} moves`).toBe(true);
}
