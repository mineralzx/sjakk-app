import type { ThemeId } from './themes.ts';

/** One puzzle as stored in public/puzzles/<rating>.json. */
export interface Puzzle {
  id: string;
  /** The position BEFORE the opponent's move. */
  fen: string;
  /** UCI moves. The first is the opponent's, then the player's, and so on. */
  moves: string[];
  /** Lichess puzzle rating. */
  rating: number;
  themes: ThemeId[];
  /** Other first moves for the player that are just as good. Lichess puzzles have none. */
  also?: string[];
  /** Made from a mistake in one of the player's own games. */
  own?: {
    opponent: string;
    /** What the player did instead, in English notation. */
    played: string;
  };
}

export interface PuzzleBucket {
  /** Inclusive. */
  min: number;
  /** Exclusive. */
  max: number;
  file: string;
  count: number;
  themes: Partial<Record<ThemeId, number>>;
}

export interface PuzzleIndex {
  source: string;
  license: string;
  total: number;
  buckets: PuzzleBucket[];
}
