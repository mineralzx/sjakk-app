import { Chess } from 'chess.js';
import { norwegianSan } from '../board/notation.ts';
import type { OpeningLine, OpeningMove } from './types.ts';

/** One move in a line, ready to show. */
export interface Step {
  color: 'w' | 'b';
  /** Full move number, the same for white's move and black's reply. */
  number: number;
  uci: string;
  from: string;
  to: string;
  /** Norwegian notation. */
  san: string;
  /** The position after the move. */
  fen: string;
  why?: string;
}

const START_FEN = new Chess().fen();

export function lineSteps(moves: OpeningMove[]): Step[] {
  const game = new Chess();
  return moves.map(({ move, why }, ply) => {
    const { color, lan, from, to, san } = game.move(move);
    return { color, number: Math.floor(ply / 2) + 1, uci: lan, from, to, san: norwegianSan(san), fen: game.fen(), why };
  });
}

/** The position after `ply` moves. */
export const fenAt = (steps: Step[], ply: number) => steps[ply - 1]?.fen ?? START_FEN;

/** The first time, `learn` shows every move with an arrow. Only `memory` counts. */
export type Phase = 'learn' | 'memory';

/** One round through a line. Immutable: every change returns a new state. */
export interface Training {
  color: 'w' | 'b';
  steps: Step[];
  phase: Phase;
  /** Moves played so far. */
  ply: number;
  /** The last wrong move, until the player tries again or takes a hint. */
  wrong: string | null;
  /** Wrong moves in this position. */
  misses: number;
  /** 1 points out the piece, 2 shows the move. */
  hint: 0 | 1 | 2;
  /** No mistakes and no hints in this phase. */
  clean: boolean;
}

/** The move is shown after this many wrong tries. */
const MAX_MISSES = 2;

const NEW_POSITION = { wrong: null, misses: 0, hint: 0 } as const;

export function startTraining(color: 'w' | 'b', { moves }: OpeningLine, practised: boolean): Training {
  return { color, steps: lineSteps(moves), phase: practised ? 'memory' : 'learn', ply: 0, clean: true, ...NEW_POSITION };
}

/** From the beginning again, now without arrows. */
export function startFromMemory(training: Training): Training {
  return { ...training, phase: 'memory', ply: 0, clean: true, ...NEW_POSITION };
}

export const isFinished = ({ ply, steps }: Training) => ply === steps.length;

/** The move the player should make now, or null when it is not their turn. */
export function expectedStep({ color, ply, steps }: Training): Step | null {
  const step = steps[ply];
  return step?.color === color ? step : null;
}

/** How much of the expected move the player can see. */
export function shownHelp({ phase, misses, hint }: Training): 'none' | 'piece' | 'move' {
  if (phase === 'learn' || misses >= MAX_MISSES || hint === 2) return 'move';
  return hint === 1 ? 'piece' : 'none';
}

const advance = (training: Training): Training => ({ ...training, ply: training.ply + 1, ...NEW_POSITION });

export function playOpponentMove(training: Training): Training {
  return isFinished(training) || expectedStep(training) ? training : advance(training);
}

/** Tries a legal move for the player. */
export function playMove(training: Training, uci: string): Training {
  const expected = expectedStep(training);
  if (!expected) return training;
  if (uci === expected.uci) return advance(training);
  const { san } = new Chess(fenAt(training.steps, training.ply)).move(uci);
  return { ...training, wrong: norwegianSan(san), misses: training.misses + 1, hint: 0, clean: false };
}

export function takeHint(training: Training): Training {
  if (!expectedStep(training) || shownHelp(training) === 'move') return training;
  return { ...training, wrong: null, hint: training.hint === 0 ? 1 : 2, clean: false };
}

/** The moves so far in pairs, each starting with the player's move. With black, the first is white's opening move alone. */
export function exchanges({ color, ply, steps }: Training): Step[][] {
  const groups: Step[][] = [];
  for (const step of steps.slice(0, ply)) {
    if (step.color === color || !groups.length) groups.push([step]);
    else groups.at(-1)!.push(step);
  }
  return groups;
}
