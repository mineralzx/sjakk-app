import { Chess } from 'chess.js';
import { expect, it } from 'vitest';
import { withEngine } from '../../scripts/node-engine.ts';
import { playOpponentMove, playerColor, startPuzzle, tryMove } from '../puzzles/solver.ts';
import { analyseGame } from './analyse.ts';
import { isFromGame, mistakePuzzles } from './mistakes.ts';

it('makes a puzzle of an overlooked threat, and accepts every move that stops it', async () => {
  await withEngine(async (engine) => {
    const review = (await analyseGame(engine, { moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'] }))!;
    const puzzles = await mistakePuzzles(engine, review, { id: 'x', color: 'b', opponent: 'Ella', rating: 800 });
    expect(puzzles).toHaveLength(1);
    const { moves, also, own } = puzzles![0]!;
    expect([moves[1], ...also!]).toEqual(expect.arrayContaining(['g7g6', 'd8e7', 'd8f6']));
    expect(own!.played).toBe('Nf6');
  });
}, 30_000);

it('makes puzzles from the player’s own mistakes', async () => {
  // White misses mate on f7.
  const game = new Chess();
  const moves = 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qf3 Nd4 Qd3 d5 Bxd5 Nxd5 exd5 Bf5 Qc4 b5 Qc3 Bb4 Qg3 Nxc2+'.split(' ').map((move) => game.move(move).lan);
  await withEngine(async (engine) => {
    const review = (await analyseGame(engine, { moves }))!;
    const about = { id: 'parti', color: 'w' as const, opponent: 'Ella', rating: 812.4 };
    const puzzles = (await mistakePuzzles(engine, review, about))!;
    const missed = puzzles[0]!;
    expect(missed).toMatchObject({ id: 'own-parti-6', moves: ['g8f6', 'h5f7'], rating: 812, own: { opponent: 'Ella', played: 'Qf3' } });
    expect(missed.themes).toContain('mateIn1');

    for (const puzzle of puzzles) {
      expect(isFromGame(puzzle, 'parti')).toBe(true);
      expect(playerColor(puzzle)).toBe('w');
      const state = playOpponentMove(startPuzzle(puzzle));
      for (const move of [puzzle.moves[1]!, ...puzzle.also!]) expect(tryMove(state, move).result).toBe('correct');
      const played = new Chess(state.fen).move(puzzle.own!.played).lan;
      expect(tryMove(state, played).result, 'the mistake is still a mistake').toBe('wrong');
    }
    expect(await mistakePuzzles(engine, review, about, () => true)).toBeNull();
  });
}, 60_000);
