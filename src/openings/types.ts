/** All moves are in UCI ('e2e4', 'e1g1' for castling), from the starting position. */

export interface Opening {
  /** Used in addresses and saved data, so do not change it later. */
  id: string;
  name: string;
  /** The colour the player has. */
  color: 'w' | 'b';
  /** Recommended from this puzzle rating. */
  level: number;
  /** One short line for the list. */
  summary: string;
  /** What the opening is about, in a few sentences. */
  idea: string;
  /** Typical plans after the opening. */
  plans: string[];
  /** The main line first, then 2–4 variations. In a position the player always has the same move. */
  lines: OpeningLine[];
  traps: OpeningTrap[];
}

export interface OpeningLine {
  id: string;
  name: string;
  /** When it comes up, and what to aim for. */
  text: string;
  /** Ends with the player's move. */
  moves: OpeningMove[];
}

export interface OpeningMove {
  move: string;
  /** Why it is played. Always there for the player's moves. */
  why?: string;
}

export interface OpeningTrap {
  id: string;
  name: string;
  text: string;
  /** Who the trap is good for. */
  winner: 'w' | 'b';
  moves: OpeningMove[];
}
