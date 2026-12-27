import { describe, expect, it } from 'vitest';
import { createLocalStorage } from './local-storage.ts';
import { DEFAULT_SETTINGS } from './types.ts';

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe('local storage', () => {
  it('saves settings one at a time', async () => {
    const store = memoryStore();
    const storage = createLocalStorage(() => store);
    await storage.saveSettings({ puzzleLevel: 'hard' });
    await storage.saveSettings({ puzzleTheme: 'fork' });
    expect(await storage.getSettings()).toEqual({ ...DEFAULT_SETTINGS, puzzleLevel: 'hard', puzzleTheme: 'fork' });
  });

  it('keeps recent puzzles in order without duplicates', async () => {
    const store = memoryStore();
    const storage = createLocalStorage(() => store);
    for (const id of ['a', 'b', 'a']) await storage.addRecentPuzzleId(id);
    expect(await storage.getRecentPuzzleIds()).toEqual(['b', 'a']);
  });

  it('survives damaged data and blocked storage', async () => {
    const damaged = memoryStore({ 'sjakk.settings': '{oops', 'sjakk.recentPuzzles': '{"a":1}' });
    expect(await createLocalStorage(() => damaged).getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(await createLocalStorage(() => damaged).getRecentPuzzleIds()).toEqual([]);

    const blocked = createLocalStorage(() => {
      throw new Error('blocked');
    });
    await blocked.saveSettings({ puzzleLevel: 'hard' });
    expect(await blocked.getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
