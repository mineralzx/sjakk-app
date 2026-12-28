import { describe, expect, it } from 'vitest';
import { expectedMove, isPlayersTurn, playOpponentMove, playerColor, solutionLine, startPuzzle, tryMove } from './solver.ts';
import type { Puzzle } from './types.ts';

const FORK: Puzzle = {
  id: '00sJb',
  fen: 'Q1b2r1k/p2np2p/5bp1/q7/5P2/4B3/PPP3PP/2KR1B1R w - - 1 17',
  moves: ['d1d7', 'a5e1', 'd7d1', 'e1e3', 'c1b1', 'e3b6'],
  rating: 2235,
  themes: ['fork'],
};

// Both rooks can mate on the back rank.
const TWO_MATES: Puzzle = {
  id: 'two-mates',
  fen: '6k1/5ppp/p7/8/8/8/2R5/1R4K1 b - - 0 1',
  moves: ['a6a5', 'b1b8'],
  rating: 500,
  themes: ['mateIn1', 'backRankMate'],
};

const PROMOTION: Puzzle = {
  id: 'promotion',
  fen: '8/P6k/8/8/8/8/6p1/6K1 b - - 0 1',
  moves: ['h7g7', 'a7a8q'],
  rating: 500,
  themes: ['endgame'],
};

describe('solver', () => {
  it('accepts every good answer to a puzzle from the player’s own game, but only as the first move', () => {
    const own = { ...FORK, also: ['a5a2', 'e1e3'] };
    const state = playOpponentMove(startPuzzle(own));
    expect(tryMove(state, 'a5a2').result).toBe('correct');
    expect(tryMove(state, 'a5b5').result).toBe('wrong');
    expect(tryMove(playOpponentMove(startPuzzle(FORK)), 'a5a2').result).toBe('wrong');
  });

  it('plays the first move for the opponent and gives the player the other colour', () => {
    const start = startPuzzle(FORK);
    expect(playerColor(FORK)).toBe('b');
    expect(isPlayersTurn(start)).toBe(false);
    const state = playOpponentMove(start);
    expect(state.lastMove?.lan).toBe('d1d7');
    expect(isPlayersTurn(state)).toBe(true);
    expect(expectedMove(state)).toBe('a5e1');
  });

  it('runs through a whole solution', () => {
    let state = playOpponentMove(startPuzzle(FORK));
    for (const uci of ['a5e1', 'e1e3', 'e3b6']) {
      const attempt = tryMove(state, uci);
      if (attempt.result !== 'correct') throw new Error(`${uci} was ${attempt.result}`);
      state = playOpponentMove(attempt.state);
    }
    expect(state.solved).toBe(true);
    expect(state.played).toEqual(FORK.moves);
  });

  it('separates wrong moves from illegal ones', () => {
    const state = playOpponentMove(startPuzzle(FORK));
    expect(tryMove(state, 'a5a8').result).toBe('illegal');
    expect(tryMove(state, 'a5a2').result).toBe('wrong');
    expect(tryMove(startPuzzle(FORK), 'd1d7').result).toBe('illegal');
  });

  it('accepts every move that gives mate, not just the one in the solution', () => {
    const state = playOpponentMove(startPuzzle(TWO_MATES));
    for (const uci of ['b1b8', 'c2c8']) {
      const attempt = tryMove(state, uci);
      if (attempt.result !== 'correct') throw new Error(`${uci} was ${attempt.result}`);
      expect(attempt.state.solved).toBe(true);
    }
    expect(tryMove(state, 'b1b7').result).toBe('wrong');
  });

  it('needs the right promotion piece', () => {
    const state = playOpponentMove(startPuzzle(PROMOTION));
    expect(tryMove(state, 'a7a8n').result).toBe('wrong');
    expect(tryMove(state, 'a7a8q').result).toBe('correct');
  });

  it('lists every position in the solution', () => {
    const line = solutionLine(FORK);
    expect(line).toHaveLength(6);
    expect(line[0]!.move.san).toBe('Rxd7');
  });
});
