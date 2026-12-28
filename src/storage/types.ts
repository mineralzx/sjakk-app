import type { Experience, PlacementResult } from '../adaptive/placement.ts';
import { START_RATINGS, type PuzzleResult, type Ratings } from '../adaptive/ratings.ts';
import type { Review } from '../adaptive/repetition.ts';
import type { ThemeId } from '../puzzles/themes.ts';
import type { Session } from '../session/session.ts';

export type Appearance = 'auto' | 'light' | 'dark';
export type BoardColor = 'hav' | 'fiolett' | 'korall' | 'sol';
export type SoundLevel = 'off' | 'low' | 'high';

export interface Settings {
  appearance: Appearance;
  board: BoardColor;
  sound: SoundLevel;
  /** Null until the player has told us about themselves. */
  profile: null | { experience: Experience; test: PlacementResult | null };
}

export interface PuzzleAttempt {
  id: string;
  time: number;
  puzzleId: string;
  puzzleRating: number;
  themes: ThemeId[];
  result: PuzzleResult;
  source: 'test' | 'training' | 'review';
  /** The player's puzzle rating afterwards. */
  ratingAfter: number;
}

export interface LessonResult {
  id: string;
  time: number;
  /** Tasks solved on the first try. */
  firstTry: number;
  tasks: number;
}

export interface GameRecord {
  id: string;
  time: number;
  botId: string;
  botRating: number;
  color: 'w' | 'b';
  /** Seen from the player. */
  score: 0 | 0.5 | 1;
  reason: string;
  /** UCI moves from the starting position. */
  moves: string[];
  /** False when the player took back a move or got a hint. */
  rated: boolean;
  ratingAfter: number;
}

export interface CurrentGame {
  botId: string;
  color: 'w' | 'b';
  moves: string[];
  helped: boolean;
}

/** Everything the app knows about the player. */
export interface AppData {
  settings: Settings;
  ratings: Ratings;
  /** Oldest first. */
  attempts: PuzzleAttempt[];
  reviews: Review[];
  lessons: LessonResult[];
  /** Oldest first. */
  games: GameRecord[];
  currentGame: CurrentGame | null;
  /** Days with a finished session, as YYYY-MM-DD. */
  sessionDays: string[];
  /** Today's session, so the player can close the app and go on. Not in backups. */
  session: Session | null;
}

export const EMPTY_DATA: AppData = {
  settings: { appearance: 'auto', board: 'hav', sound: 'high', profile: null },
  ratings: START_RATINGS,
  attempts: [],
  reviews: [],
  lessons: [],
  games: [],
  currentGame: null,
  sessionDays: [],
  session: null,
};

/** Values saved as one piece. */
export type SingleKey = 'settings' | 'ratings' | 'currentGame' | 'sessionDays' | 'session';
/** Lists saved item by item, by id. */
export type ListKey = 'attempts' | 'reviews' | 'lessons' | 'games';

/**
 * Everything the app saves goes through this interface, so that a server
 * (for example Supabase) can replace IndexedDB without other changes.
 */
export interface AppStorage {
  load(): Promise<AppData>;
  save<K extends SingleKey>(key: K, value: AppData[K]): Promise<void>;
  put<K extends ListKey>(list: K, item: AppData[K][number]): Promise<void>;
  remove(list: ListKey, id: string): Promise<void>;
  replaceAll(data: AppData): Promise<void>;
}
