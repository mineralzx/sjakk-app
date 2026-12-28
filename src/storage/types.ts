import type { Experience, PlacementResult } from '../adaptive/placement.ts';
import { START_RATINGS, type PuzzleResult, type Ratings } from '../adaptive/ratings.ts';
import type { Review } from '../adaptive/repetition.ts';
import type { Clock, TimeControlId } from '../play/clock.ts';
import type { OpeningPractice } from '../play/practice.ts';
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
  /** For games against bots. */
  timeControl: TimeControlId;
  /** How many days a week the player wants to finish a session. */
  weeklyGoal: number;
  /** The Monday of the last weekly report the player has opened, as YYYY-MM-DD. */
  reportSeen: string | null;
}

export interface PuzzleAttempt {
  id: string;
  time: number;
  puzzleId: string;
  puzzleRating: number;
  themes: ThemeId[];
  result: PuzzleResult;
  source: 'test' | 'training' | 'review' | 'streak';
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
  /** The mistakes have become puzzles. That happens only once. */
  mistakesSaved?: boolean;
}

/** A game from another place, pasted in to be reviewed. */
export interface ImportedGame {
  id: string;
  time: number;
  white: string;
  black: string;
  /** The player's side. */
  color: 'w' | 'b';
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  /** When the game did not start from the normal position. */
  fen?: string;
  moves: string[];
  mistakesSaved?: boolean;
}

export interface CurrentGame {
  botId: string;
  color: 'w' | 'b';
  moves: string[];
  helped: boolean;
  /** The bot plays the moves of an opening the player is learning, as long as it can. */
  practice?: OpeningPractice;
  /** Null or missing: no time limit. */
  clock?: Clock | null;
}

/** The player's personal bests. */
export interface Records {
  puzzleStreak: number;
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
  /** Oldest first. */
  imports: ImportedGame[];
  records: Records;
  currentGame: CurrentGame | null;
  /** Days with a finished session, as YYYY-MM-DD. */
  sessionDays: string[];
  /** Today's session, so the player can close the app and go on. Not in backups. */
  session: Session | null;
}

export const EMPTY_DATA: AppData = {
  settings: { appearance: 'auto', board: 'hav', sound: 'high', profile: null, timeControl: 'none', weeklyGoal: 4, reportSeen: null },
  ratings: START_RATINGS,
  attempts: [],
  reviews: [],
  lessons: [],
  games: [],
  imports: [],
  records: { puzzleStreak: 0 },
  currentGame: null,
  sessionDays: [],
  session: null,
};

/** Values saved as one piece. */
export type SingleKey = 'settings' | 'ratings' | 'records' | 'currentGame' | 'sessionDays' | 'session';
/** Lists saved item by item, by id. */
export type ListKey = 'attempts' | 'reviews' | 'lessons' | 'games' | 'imports';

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
