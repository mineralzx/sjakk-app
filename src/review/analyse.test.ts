import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startNodeEngine } from '../../scripts/node-engine.ts';
import type { Engine } from '../engine/engine.ts';
import { analyseGame, biggestMistakes } from './analyse.ts';

let engine: Engine;
beforeAll(async () => {
  engine = await startNodeEngine();
});
afterAll(() => engine.close());

/** `text` is the moves in ordinary notation. */
async function review(text: string, fen?: string) {
  const game = new Chess(fen);
  const moves = text.split(' ').map((move) => game.move(move).lan);
  const result = (await analyseGame(engine, { fen, moves }))!;
  return { ...result, verdicts: Object.fromEntries(result.moves.map(({ ply, san, verdict }) => [`${ply}:${san}`, verdict])) };
}

describe('analyseGame', () => {
  it('sees what was special in Morphy’s game at the opera', async () => {
    const { verdicts, accuracy } = await review(
      'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#',
    );
    expect(verdicts).toMatchObject({ '0:e4': 'book', '30:Qb8+': 'brilliant', '32:Rd8#': 'best' });
    expect(accuracy.w).toBeGreaterThan(90);
    expect(accuracy.w).toBeGreaterThan(accuracy.b!);
  }, 30_000);

  it('finds the most important mistakes and what they were about', async () => {
    // White misses mate on f7, and later loses a rook to a knight fork.
    const game = await review('e4 e5 Qh5 Nc6 Bc4 Nf6 Qf3 Nd4 Qd3 d5 Bxd5 Nxd5 exd5 Bf5 Qc4 b5 Qc3 Bb4 Qg3 Nxc2+');
    const mistakes = biggestMistakes(game, 'w');
    expect(mistakes.length).toBeLessThanOrEqual(3);
    expect(mistakes[0]).toMatchObject({ ply: 6, move: 'h5f3', verdict: 'blunder', theme: 'mateIn1' });
    expect(mistakes[0]!.best[0]).toBe('h5f7');
    expect(mistakes.map(({ ply }) => ply)).toEqual(mistakes.map(({ ply }) => ply).toSorted((a, b) => a - b));
  }, 30_000);

  it('can start from any position, and knows a draw by repetition', async () => {
    // White is a queen up, and lets Black repeat the position.
    const { moves } = await review('Kg2 Kg7 Kg1 Kg8 Kg2 Kg7 Kg1 Kg8', '6k1/8/8/1Q6/8/8/8/6K1 w - - 0 1');
    expect(moves[0]!.color).toBe('w');
    expect(moves.every(({ opening }) => !opening)).toBe(true);
    expect(moves.at(-2)).toMatchObject({ san: 'Kg1', verdict: 'blunder' });
  }, 30_000);

  it('stops when it is cancelled', async () => {
    expect(await analyseGame(engine, { moves: ['e2e4', 'e7e5'] }, undefined, () => true)).toBeNull();
  });
});
