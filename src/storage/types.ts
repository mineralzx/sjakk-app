import type { LevelId, ThemeChoice } from '../puzzles/pick.ts';

export type Appearance = 'auto' | 'light' | 'dark';

export interface Settings {
  appearance: Appearance;
  puzzleLevel: LevelId;
  puzzleTheme: ThemeChoice;
}

export const DEFAULT_SETTINGS: Settings = {
  appearance: 'auto',
  puzzleLevel: 'beginner',
  puzzleTheme: 'all',
};

/**
 * Everything the app saves goes through this interface. It is async so that the
 * implementation can move to IndexedDB (phase 2) or a server without other changes.
 */
export interface AppStorage {
  getSettings(): Promise<Settings>;
  saveSettings(patch: Partial<Settings>): Promise<void>;
  /** Oldest first. */
  getRecentPuzzleIds(): Promise<string[]>;
  addRecentPuzzleId(id: string): Promise<void>;
}
