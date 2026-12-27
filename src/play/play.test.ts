import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startNodeEngine } from '../../scripts/node-engine.ts';
import { analyseGame } from '../engine/analysis.ts';
import type { Engine } from '../engine/engine.ts';
import type { EngineLine } from '../engine/uci.ts';
import { chooseBotMove, chooseHumanMove, openingMove } from './bot-move.ts';
import { BOTS, getBot, suggestBot } from './bots.ts';
import { gameEnd, scoreFor } from './result.ts';

const START = new Chess().fen();
const line = (rank: number, move: string, value: number): EngineLine => ({ rank, depth: 5, score: { type: 'cp', value }, moves: [move] });
const LINES = [line(1, 'e2e4', 40), line(2, 'd2d4', 30), line(3, 'a2a4', -120), line(4, 'g2g4', -900)];

describe('bots', () => {
  it('are eight, from weak to strong, with legal openings', () => {
    expect(BOTS).toHaveLength(8);
    expect(BOTS.map(({ rating }) => rating)).toEqual(BOTS.map(({ rating }) => rating).toSorted((a, b) => a - b));
    for (const { openings } of BOTS) {
      for (const moves of openings) {
        const game = new Chess();
        for (const move of moves) expect(game.move(move).lan).toBe(move);
      }
    }
  });

  it('are suggested by level', () => {
    expect(suggestBot(300).id).toBe('ella');
    expect(suggestBot(1180).id).toBe('ingrid');
    expect(suggestBot(2600).id).toBe('viktor');
  });

  it('follow their openings, and leave them when the player does', () => {
    const lars = getBot('lars');
    expect(openingMove(lars, [], () => 0)).toBe('d2d4');
    expect(openingMove(lars, ['e2e4'], () => 0)).toBe('c7c6');
    expect(openingMove(lars, ['a2a3'], () => 0)).toBeNull();
  });
});

describe('chooseHumanMove', () => {
  /** How often each move is chosen, over an even spread of random numbers. */
  function shares(spread: number, limit: number) {
    const count: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) {
      const move = chooseHumanMove(START, LINES, { depth: 5, spread, limit }, 'wild', () => (i + 0.5) / 1000);
      count[move] = (count[move] ?? 0) + 1;
    }
    return count;
  }

  it('prefers good moves, but not always', () => {
    const { e2e4 = 0, d2d4 = 0, a2a4 = 0 } = shares(9, 35);
    expect(e2e4).toBeGreaterThan(d2d4);
    expect(d2d4).toBeGreaterThan(a2a4);
    expect(a2a4).toBeGreaterThan(50);
  });

  it('errs more with a larger spread', () => {
    expect(shares(20, 35).a2a4).toBeGreaterThan(shares(5, 35).a2a4 ?? 0);
  });

  it('never makes a mistake beyond the limit', () => {
    expect(shares(40, 35).g2g4).toBeUndefined();
    expect(shares(40, 90).g2g4).toBeGreaterThan(0);
  });
});

describe('gameEnd', () => {
  const after = (...moves: string[]) => {
    const game = new Chess();
    for (const move of moves) game.move(move);
    return gameEnd(game);
  };

  it('knows who won', () => {
    const mate = after('f2f3', 'e7e5', 'g2g4', 'd8h4')!;
    expect(mate).toEqual({ winner: 'b', reason: 'Matt' });
    expect([scoreFor(mate, 'w'), scoreFor(mate, 'b')]).toEqual([0, 1]);
  });

  it('knows the draws', () => {
    expect(gameEnd(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ winner: null, reason: 'Patt' });
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    expect(after(...shuffle, ...shuffle)?.reason).toBe('Samme stilling tre ganger');
    expect(after('e2e4')).toBeNull();
  });
});

describe('with the engine', () => {
  let engine: Engine;
  beforeAll(async () => {
    engine = await startNodeEngine();
  });
  afterAll(() => engine.close());

  it('every bot answers with a legal move without delay', async () => {
    const moves = ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6'];
    for (const bot of BOTS) {
      const start = performance.now();
      const move = await chooseBotMove(engine, bot, moves);
      expect(performance.now() - start, bot.name).toBeLessThan(2500);
      const game = new Chess();
      for (const played of moves) game.move(played);
      expect(game.move(move).lan).toBe(move);
    }
  }, 30_000);

  it('finds the most important mistakes and what they were about', async () => {
    // White misses mate on f7, and later loses a rook to a knight fork.
    const moves = [
      'e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f3', 'c6d4', 'f3d3', 'd7d5',
      'c4d5', 'f6d5', 'e4d5', 'c8f5', 'd3c4', 'b7b5', 'c4c3', 'f8b4', 'c3g3', 'd4c2',
    ];
    const mistakes = await analyseGame(engine, moves, 'w');
    expect(mistakes.length).toBeLessThanOrEqual(3);
    expect(mistakes[0]).toMatchObject({ ply: 6, played: 'h5f3', better: 'h5f7', theme: 'mateIn1' });
    expect(mistakes.map(({ ply }) => ply)).toEqual(mistakes.map(({ ply }) => ply).toSorted((a, b) => a - b));
  }, 30_000);
});
