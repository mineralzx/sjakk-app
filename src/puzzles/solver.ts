import { Chess, type Move } from 'chess.js';
import type { Puzzle } from './types.ts';

/** Where the player is in a puzzle. Immutable: every change returns a new state. */
export interface SolverState {
  puzzle: Puzzle;
  /** Moves played so far, in UCI. May differ from the solution only by another mate. */
  played: string[];
  fen: string;
  lastMove: Move | null;
  solved: boolean;
}

export type Attempt =
  | { result: 'illegal' }
  | { result: 'wrong'; move: Move }
  | { result: 'correct'; state: SolverState };

export function startPuzzle(puzzle: Puzzle): SolverState {
  return { puzzle, played: [], fen: puzzle.fen, lastMove: null, solved: false };
}

/** The colour the player has: the opponent of whoever moves first in the FEN. */
export function playerColor(puzzle: Puzzle): 'w' | 'b' {
  return puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w';
}

export function isPlayersTurn(state: SolverState): boolean {
  return !state.solved && state.played.length % 2 === 1;
}

/** The next move in the solution. */
export function expectedMove(state: SolverState): string | null {
  return state.puzzle.moves[state.played.length] ?? null;
}

/** Plays the opponent's next move from the solution. */
export function playOpponentMove(state: SolverState): SolverState {
  const uci = expectedMove(state);
  if (state.solved || state.played.length % 2 !== 0 || !uci) return state;
  const game = new Chess(state.fen);
  return advance(state, game, game.move(uci));
}

/**
 * Tries the player's move. All moves in a solution are "only moves", with two exceptions:
 * any move that gives mate, and the ones a puzzle from the player's own game lists.
 */
export function tryMove(state: SolverState, uci: string): Attempt {
  if (!isPlayersTurn(state)) return { result: 'illegal' };
  const game = new Chess(state.fen);
  let move: Move;
  try {
    move = game.move(uci);
  } catch {
    return { result: 'illegal' };
  }
  const alsoGood = state.played.length === 1 && state.puzzle.also?.includes(move.lan);
  if (move.lan !== expectedMove(state) && !alsoGood && !game.isCheckmate()) return { result: 'wrong', move };
  return { result: 'correct', state: advance(state, game, move) };
}

function advance(state: SolverState, game: Chess, move: Move): SolverState {
  const played = [...state.played, move.lan];
  return {
    ...state,
    played,
    fen: game.fen(),
    lastMove: move,
    solved: played.length === state.puzzle.moves.length || (played.length % 2 === 0 && game.isCheckmate()),
  };
}

export interface LineStep {
  fen: string;
  move: Move;
}

/** Every position in the solution, for stepping through it afterwards. */
export function solutionLine(puzzle: Puzzle): LineStep[] {
  const game = new Chess(puzzle.fen);
  return puzzle.moves.map((uci) => {
    const move = game.move(uci);
    return { fen: game.fen(), move };
  });
}
