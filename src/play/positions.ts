import data from '../content/positions.json';
import { OPENINGS } from '../openings/openings.ts';
import { replay } from './bot-move.ts';

export type Goal = 'win' | 'even' | 'hold';

/** A position to play on from. */
export interface Position {
  id: string;
  title: string;
  text: string;
  /** `win`: the player is better. `even`: nobody is. `hold`: the opponent has more to play for, but it is a draw. */
  goal: Goal;
  /** The rating it suits. */
  level: number;
  fen: string;
  /** The player's side. */
  color: 'w' | 'b';
}

export const GOALS: Record<Goal, string> = {
  win: 'Du har fordelen. Spill den trygt inn.',
  even: 'Stillingen er jevn. Gjør den litt bedre for hvert trekk.',
  hold: 'Motstanderen har mest å spille for. Hold remis.',
};

/** How many moves the player makes. */
export const POSITION_MOVES = 10;

/** Chosen by hand, and checked with Stockfish. The player is to move. */
export const CHOSEN: Position[] = (data as Omit<Position, 'color'>[]).map((position) => ({
  ...position, color: position.fen.split(' ')[1] as 'w' | 'b',
}));

/** Where the opening lines end, so the player learns what comes next. */
export const AFTER_OPENINGS: Position[] = OPENINGS.flatMap(({ id, name, color, level, lines }) =>
  lines.map((line) => ({
    id: `${id}/${line.id}`,
    title: `${name}, ${line.name}`,
    text: 'Åpningen er ferdig, og midtspillet begynner. Få med alle brikkene, og ha en plan bak hvert trekk.',
    goal: 'even' as const,
    level,
    fen: replay({ moves: line.moves.map(({ move }) => move) }).fen(),
    color,
  })));

/** How many positions near the player's level to take turns between. */
const NEAREST = 6;

/** The position for the player's nth time. Takes turns between the two kinds, and between positions near the level. */
export function choosePosition(rating: number, turn: number): Position {
  const from = turn % 2 ? AFTER_OPENINGS : CHOSEN;
  const nearest = from.toSorted((a, b) => Math.abs(a.level - rating) - Math.abs(b.level - rating)).slice(0, NEAREST);
  return nearest[Math.floor(turn / 2) % nearest.length]!;
}
