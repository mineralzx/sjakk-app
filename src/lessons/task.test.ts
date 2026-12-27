import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startNodeEngine } from '../../scripts/node-engine.ts';
import type { Engine } from '../engine/engine.ts';
import {
  defend, expectedMove, fenOf, isPlayersTurn, movesLeft, outOfReachEnd, playEnd, playReply, startFind, startGame, tryMove, type FindState,
} from './task.ts';
import type { FindTask, PlayTask } from './types.ts';

const TEXTS = { prompt: 'Oppgaven', hint: 'Hintet', explanation: 'Forklaringen' };
const find = (task: Pick<FindTask, 'fen' | 'moves' | 'check'> & Partial<FindTask>): FindState => startFind({ kind: 'find', ...TEXTS, ...task });
const play = (goal: PlayTask['goal'], fen: string, maxMoves = 10): PlayTask => ({ kind: 'play', ...TEXTS, goal, fen, maxMoves });

function right(state: FindState, uci: string): FindState {
  const attempt = tryMove(state, uci);
  if ('wrong' in attempt) throw new Error(`${uci}: ${attempt.wrong.text}`);
  return attempt.right;
}

function wrong(state: FindState, uci: string) {
  const attempt = tryMove(state, uci);
  if ('right' in attempt) throw new Error(`${uci} was accepted`);
  return attempt.wrong;
}

describe('find tasks', () => {
  const FORK = find({ fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', moves: ['d5c7', 'e8d7', 'c7a8'], check: 'only', wrong: { d5f6: 'Kongen går bare unna.' } });

  it('follows the line, with the opponent in between', () => {
    let state = right(FORK, 'd5c7');
    expect([state.solved, isPlayersTurn(state)]).toEqual([false, false]);
    state = playReply(state);
    expect([isPlayersTurn(state), expectedMove(state)]).toEqual([true, 'c7a8']);
    state = right(state, 'c7a8');
    expect(state.solved).toBe(true);
    expect(new Chess(fenOf(state)).get('a8')?.type).toBe('n');
  });

  it('explains wrong moves', () => {
    expect(wrong(FORK, 'd5f6')).toEqual({ san: 'Sf6+', text: 'Kongen går bare unna.', neutral: false });
    expect(wrong(FORK, 'e1e2')).toEqual({ san: 'Ke2', text: 'Det finnes et bedre trekk.', neutral: false });
    // The same move later in the line is another mistake.
    const later = playReply(right(FORK, 'd5c7'));
    expect(wrong(later, 'e1e2').text).toBe('Det finnes et bedre trekk.');
  });

  it('is neutral when other moves are fine too', () => {
    const task = find({ fen: new Chess().fen(), moves: ['e2e4', 'e7e5', 'g1f3'], also: ['d2d4'], check: 'good' });
    expect(wrong(task, 'g1f3').neutral).toBe(true);
    expect(right(task, 'd2d4').solved).toBe(true);
    expect(right(task, 'e2e4').solved).toBe(false);
  });

  it('accepts every mate, but not when the task is about a rule', () => {
    const mates = { fen: '6k1/5ppp/8/p7/8/8/2R5/1R4K1 w - - 0 1', moves: ['b1b8'] };
    expect(right(find({ ...mates, check: 'mate' }), 'c2c8').solved).toBe(true);
    expect(wrong(find({ ...mates, check: 'mate' }), 'b1b7').neutral).toBe(false);
    expect(wrong(find({ ...mates, check: 'rule' }), 'c2c8').neutral).toBe(true);
  });

  it('tells promotions apart', () => {
    const task = find({ fen: '8/P6k/8/8/8/8/8/6K1 w - - 0 1', moves: ['a7a8q'], check: 'only', wrong: { a7a8b: 'En løper er ikke nok til matt.' } });
    expect(right(task, 'a7a8q').solved).toBe(true);
    expect(wrong(task, 'a7a8b').text).toBe('En løper er ikke nok til matt.');
  });
});

describe('play tasks', () => {
  const after = (task: PlayTask, ...moves: string[]) => playEnd(task, startGame(task.fen, moves));

  it('ends a mate task with mate, stalemate or no moves left', () => {
    const mate = play('mate', '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 2);
    expect(after(mate)).toBeNull();
    expect(after(mate, 'f1f8')).toMatchObject({ won: true });
    expect(after(mate, 'f1f7')).toMatchObject({ won: false, title: 'Patt' });
    expect(after(mate, 'f1e1', 'h8g8')).toBeNull();
    expect(after(mate, 'f1e1', 'h8g8', 'e1f1')).toMatchObject({ won: false, title: 'Ingen trekk igjen' });
    expect(movesLeft(mate, startGame(mate.fen, ['f1e1']))).toBe(1);
  });

  it('ends a promotion task when the new piece is safe', () => {
    const promote = play('promote', '8/P6k/8/8/8/8/8/6K1 w - - 0 1');
    expect(after(promote, 'a7a8q')).toMatchObject({ won: true });
    expect(after(promote, 'a7a8r')).toMatchObject({ won: true });
    expect(after(promote, 'a7a8n')).toMatchObject({ won: false });
    expect(after(play('promote', '1k6/P7/8/8/8/8/8/6K1 w - - 0 1'), 'a7a8q')).toMatchObject({ won: false, title: 'Den nye brikken går tapt' });
    expect(after(play('promote', '1k6/P7/8/8/8/8/8/6KR w - - 0 1'), 'h1h8', 'b8a7')).toMatchObject({ won: false, title: 'Du mistet bonden' });
  });

  it('ends a draw task when the game is drawn or the player has held on', () => {
    const draw = play('draw', '8/8/8/8/8/3k4/3p4/3K3R b - - 0 1', 2);
    expect(after(draw, 'd3c3', 'h1h3')).toBeNull();
    // The opponent gets to answer the last move.
    expect(after(draw, 'd3c3', 'h1h3', 'c3c4')).toBeNull();
    expect(after(draw, 'd3c3', 'h1h3', 'c3c4', 'h3h4')).toMatchObject({ won: true });
    expect(after(play('draw', '8/8/8/8/8/k7/p7/K7 b - - 0 1'), 'a3b3')).toMatchObject({ won: true, text: 'Patt.' });
    expect(after(play('draw', '6k1/5ppp/8/p7/8/8/8/1R4K1 b - - 0 1'), 'a5a4', 'b1b8')).toMatchObject({ won: false, title: 'Du ble matt' });
  });
});

describe('the engine as opponent', () => {
  let engine: Engine;
  beforeAll(async () => {
    engine = await startNodeEngine();
  });
  afterAll(() => engine.close());

  const answer = async (task: PlayTask, move: string) => {
    const game = startGame(task.fen, [move]);
    return { game, ...(await defend(engine, task, game.fen())) };
  };
  const KING_AND_PAWN = play('promote', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1');
  const LUCENA = play('promote', '3K4/3P2k1/8/8/8/8/2r5/4R3 w - - 0 1');
  const PHILIDOR = play('draw', '3k4/7R/r7/3KP3/8/8/8/8 b - - 0 1');

  it('lets the player go on while the goal is within reach', async () => {
    const good: [PlayTask, string][] = [
      [KING_AND_PAWN, 'e6d6'], [LUCENA, 'e1e4'], [PHILIDOR, 'a6b6'],
      [play('mate', '8/8/8/4k3/8/8/8/R3K3 w - - 0 1'), 'e1e2'],
      [play('mate', '8/8/8/3k4/8/R7/1R6/6K1 w - - 0 1'), 'b2b4'],
      [play('promote', '8/8/8/P5k1/8/8/8/6K1 w - - 0 1'), 'a5a6'],
    ];
    for (const [task, move] of good) expect((await answer(task, move)).outOfReach, `${move} in ${task.fen}`).toBe(false);
  });

  it('says so when a move gives it away', async () => {
    const bad: [PlayTask, string][] = [
      [KING_AND_PAWN, 'e6f5'], [LUCENA, 'e1c1'], [PHILIDOR, 'a6h6'],
      [play('mate', '8/8/8/4k3/8/8/8/3QK3 w - - 0 1'), 'd1d4'],
    ];
    for (const [task, move] of bad) expect((await answer(task, move)).outOfReach, `${move} in ${task.fen}`).toBe(true);
    const { game, move } = await answer(KING_AND_PAWN, 'e6f5');
    expect(outOfReachEnd(KING_AND_PAWN, game, move)).toMatchObject({ won: false, title: 'Gevinsten glapp' });
    expect(outOfReachEnd(KING_AND_PAWN, game, move).text).toContain('Etter Kf5 kan motstanderen svare K');
  });
});
