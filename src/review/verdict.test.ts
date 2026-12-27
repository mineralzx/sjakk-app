import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { EngineLine } from '../engine/uci.ts';
import { gameAccuracy, judge, type MoveToJudge, type Verdict } from './verdict.ts';

/** Judges a move when the engine likes `best` at `score` and `second` at `secondScore`, in centipawns for the player. */
function verdict(
  fen: string, san: string, { best = san, score = 0, second = 0, after = score, ...rest }:
  { best?: string; score?: number; second?: number; after?: number } & Partial<Pick<MoveToJudge, 'previous' | 'book'>> = {},
): Verdict {
  const uci = (move: string) => new Chess(fen).move(move).lan;
  const other = new Chess(fen).moves({ verbose: true }).find(({ lan }) => lan !== uci(best))!.lan;
  const line = (rank: number, move: string, value: number): EngineLine => ({ rank, depth: 12, score: { type: 'cp', value }, moves: [move] });
  return judge({
    fen, move: uci(san), lines: [line(1, uci(best), score), line(2, other, second)], after: { type: 'cp', value: -after }, book: false, ...rest,
  }).verdict;
}

const START = new Chess().fen();

describe('ordinary moves', () => {
  it('are judged by how much winning chance they lose', () => {
    const played = (after: number) => verdict(START, 'a3', { best: 'e4', score: 30, after });
    expect([25, -60, -110, -300].map(played)).toEqual(['good', 'inaccuracy', 'mistake', 'blunder']);
  });

  it('are best when the engine agrees, even if a deeper look is less happy', () => {
    expect(verdict(START, 'e4', { score: 40, second: 35, after: 10 })).toBe('best');
  });

  it('are theory in a known opening, unless they lose something', () => {
    expect(verdict(START, 'd4', { best: 'e4', score: 30, after: 25, book: true })).toBe('book');
    expect(verdict(START, 'f3', { best: 'e4', score: 30, after: -120, book: true })).toBe('mistake');
  });
});

describe('the only good move', () => {
  const FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1';

  it('is a find', () => {
    expect(verdict(FEN, 'Qf3', { score: 0, second: -200 })).toBe('great');
    expect(verdict(FEN, 'Qf3', { score: 0, second: -40 })).toBe('best');
  });

  it('is not when it is obvious', () => {
    // Mate, a recapture, and taking a piece for free.
    expect(verdict(FEN, 'Qxf7#', { score: 2000, second: 0 })).toBe('best');
    const RECAPTURE = 'rnbqkbnr/ppp2ppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(verdict(RECAPTURE, 'Qxd5', { score: 0, second: -200, previous: 'e4d5' })).toBe('best');
    const FREE = 'rnbqkb1r/pppp1ppp/8/4p3/4n3/3P4/PPP2PPP/RNBQKBNR w KQkq - 0 1';
    expect(verdict(FREE, 'dxe4', { score: 300, second: 0 })).toBe('best');
  });
});

describe('sacrifices', () => {
  // Légal's mate: the knight takes on e5 and leaves the queen.
  const LEGAL = 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5';

  it('are brilliant when they work', () => {
    expect(verdict(LEGAL, 'Nxe5', { score: 250, second: 60 })).toBe('brilliant');
    // Morphy's queen sacrifice at the opera.
    const OPERA = '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16';
    expect(verdict(OPERA, 'Qb8+', { score: 2000, second: 400 })).toBe('brilliant');
  });

  it('are not when they lose, or when anything wins', () => {
    expect(verdict(LEGAL, 'Nxe5', { best: 'O-O', score: 60, after: -500 })).toBe('blunder');
    expect(verdict(LEGAL, 'Nxe5', { score: 1500, second: 1400 })).toBe('best');
  });

  it('are not trades, also when the pieces are taken on different squares', () => {
    // The queen can be taken, but takes the other queen first.
    const QUEENS = '3qk3/8/8/8/8/8/8/3QK3 w - - 0 1';
    expect(verdict(QUEENS, 'Qxd8+', { score: 0, second: -900 })).not.toBe('brilliant');
    const TWO_SQUARES = '6k1/1p2q1p1/rnb1pn1p/p5P1/2Q1p3/1PN1P2P/5PB1/2R2RK1 w - - 1 30';
    expect(verdict(TWO_SQUARES, 'gxf6', { score: 250, second: 0 })).not.toBe('brilliant');
  });

  it('are not when the piece is lost anyway', () => {
    // The knight in the corner has nowhere to go.
    expect(verdict('N7/pk6/8/8/8/8/6P1/6K1 w - - 0 1', 'Kf2', { score: 0, second: 0 })).not.toBe('brilliant');
  });
});

describe('accuracy', () => {
  const move = (loss: number) => ({ verdict: 'good' as const, chanceBefore: 60, chanceAfter: 60 - loss });

  it('is 100 for a perfect game, and falls with every mistake', () => {
    expect(gameAccuracy([move(0), move(0)])).toBeCloseTo(100, 0);
    const one = gameAccuracy([...Array(9).fill(move(1)), move(30)])!;
    const two = gameAccuracy([...Array(8).fill(move(1)), move(30), move(30)])!;
    expect(one).toBeLessThan(90);
    expect(two).toBeLessThan(one);
    expect(gameAccuracy([])).toBeNull();
  });
});
