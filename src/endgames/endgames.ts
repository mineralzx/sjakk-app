import data from '../content/endgames.json';
import type { PlayTask } from '../lessons/types.ts';

/** A basic endgame to play against the engine, again and again from different positions. */
export interface Endgame extends Pick<PlayTask, 'goal' | 'maxMoves' | 'prompt' | 'hint' | 'explanation'> {
  /** Used in addresses and saved data, so do not change it later. */
  id: string;
  name: string;
  /** The rating it suits. */
  level: number;
  /** The player is to move. No castling, so they can be mirrored. */
  positions: string[];
}

export const ENDGAMES = data as Endgame[];

export const getEndgame = (id: string): Endgame | undefined => ENDGAMES.find((endgame) => endgame.id === id);

export const GOAL_NAMES: Record<PlayTask['goal'], string> = { mate: 'Sett matt', promote: 'Få bonden i mål', draw: 'Hold remis' };

/** Left and right change places. */
export function mirror(fen: string): string {
  const [board, ...rest] = fen.split(' ');
  return [board!.split('/').map((rank) => [...rank].reverse().join('')).join('/'), ...rest].join(' ');
}

/** One of the positions, mirrored half of the time, so that the player learns the method and not the moves. */
export function endgameTask({ positions, goal, maxMoves, prompt, hint, explanation }: Endgame, random: () => number = Math.random): PlayTask {
  const fen = positions[Math.floor(random() * positions.length)]!;
  return { kind: 'play', goal, maxMoves, prompt, hint, explanation, fen: random() < 0.5 ? fen : mirror(fen) };
}
