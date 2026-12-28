import type { Chess } from 'chess.js';
import type { GameEnd } from './result.ts';

export type Side = 'w' | 'b';

/** A chess clock. All times are in milliseconds. */
export interface Clock {
  /** Added after each move. */
  increment: number;
  left: Record<Side, number>;
}

const MINUTE = 60_000;

export const TIME_CONTROLS = [
  { id: 'none', name: 'Uten klokke', minutes: 0, increment: 0 },
  { id: '3+2', name: '3 min + 2 sek', minutes: 3, increment: 2 },
  { id: '5', name: '5 min', minutes: 5, increment: 0 },
  { id: '10', name: '10 min', minutes: 10, increment: 0 },
  { id: '15+10', name: '15 min + 10 sek', minutes: 15, increment: 10 },
] as const;

export type TimeControlId = (typeof TIME_CONTROLS)[number]['id'];

export function newClock(id: TimeControlId): Clock | null {
  const { minutes, increment } = TIME_CONTROLS.find((control) => control.id === id)!;
  return minutes ? { increment: increment * 1000, left: { w: minutes * MINUTE, b: minutes * MINUTE } } : null;
}

/** The clock after one side has used some time. The increment comes when the move is made. */
export function spend(clock: Clock, side: Side, used: number, moved: boolean): Clock {
  const left = Math.max(0, clock.left[side] - used) + (moved ? clock.increment : 0);
  return { ...clock, left: { ...clock.left, [side]: left } };
}

/** Under this, the clock shows tenths and turns red. */
export const LOW_TIME = 20_000;

/** '4:09', and '9,4' when every tenth counts. */
export function formatTime(ms: number): string {
  if (ms < LOW_TIME) return (Math.max(0, Math.ceil(ms / 100)) / 10).toFixed(1).replace('.', ',');
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The player who is out of time loses, unless the other one has too little to ever give mate. */
export function timeoutEnd(game: Chess, loser: Side): GameEnd {
  const winner = loser === 'w' ? 'b' : 'w';
  const pieces = game.board().flat().filter((piece) => piece?.color === winner && piece.type !== 'k').map((piece) => piece!.type);
  const canMate = pieces.length > 1 || pieces.some((type) => !'nb'.includes(type));
  return canMate ? { winner, reason: 'Tiden gikk ut' } : { winner: null, reason: 'Tiden gikk ut, men det er for få brikker til å sette matt' };
}

const MIN_THINKING = 700;

/** How long the bot pretends to think: a small and uneven part of the time it has left, like a person. */
export function thinkingTime(left: number | undefined, random: () => number = Math.random): number {
  if (left === undefined) return MIN_THINKING;
  return left < LOW_TIME ? MIN_THINKING / 2 : Math.min(6000, MIN_THINKING + left * 0.02 * random());
}
