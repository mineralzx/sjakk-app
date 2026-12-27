import { LEVELS } from '../puzzles/pick.ts';
import { THEMES } from '../puzzles/themes.ts';
import { DEFAULT_SETTINGS, type AppStorage, type Settings } from './types.ts';

const RECENT_LIMIT = 500;

/** `store` can throw or be missing (private window, blocked site data). Then we keep going without saving. */
export function createLocalStorage(store: () => Pick<Storage, 'getItem' | 'setItem'>): AppStorage {
  function read(key: string): unknown {
    try {
      return JSON.parse(store().getItem(`sjakk.${key}`) ?? 'null');
    } catch {
      return null;
    }
  }
  function write(key: string, value: unknown) {
    try {
      store().setItem(`sjakk.${key}`, JSON.stringify(value));
    } catch {
      // Not saved. The app still works for this visit.
    }
  }
  const readSettings = () => cleanSettings(read('settings'));
  const readRecent = () => {
    const value = read('recentPuzzles');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  };

  return {
    getSettings: async () => readSettings(),
    saveSettings: async (patch) => write('settings', { ...readSettings(), ...patch }),
    getRecentPuzzleIds: async () => readRecent(),
    addRecentPuzzleId: async (id) =>
      write('recentPuzzles', [...readRecent().filter((other) => other !== id), id].slice(-RECENT_LIMIT)),
  };
}

/** Replaces unknown or outdated values with the defaults. */
function cleanSettings(value: unknown): Settings {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Partial<Settings>;
  return {
    appearance: saved.appearance === 'light' || saved.appearance === 'dark' ? saved.appearance : DEFAULT_SETTINGS.appearance,
    puzzleLevel: LEVELS.some(({ id }) => id === saved.puzzleLevel) ? saved.puzzleLevel! : DEFAULT_SETTINGS.puzzleLevel,
    puzzleTheme: THEMES.some(({ id }) => id === saved.puzzleTheme) ? saved.puzzleTheme! : DEFAULT_SETTINGS.puzzleTheme,
  };
}
