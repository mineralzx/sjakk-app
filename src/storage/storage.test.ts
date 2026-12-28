import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { newRating } from '../adaptive/glicko2.ts';
import type { Session } from '../session/session.ts';
import { createBackup, readBackup } from './backup.ts';
import { createDexieStorage } from './dexie-storage.ts';
import { EMPTY_DATA, type AppData, type PuzzleAttempt } from './types.ts';

const attempt = (id: string, time: number): PuzzleAttempt => ({
  id, time, puzzleId: id, puzzleRating: 900, themes: ['fork'], result: 'solved', source: 'training', ratingAfter: 910,
});

const FULL: AppData = {
  ...EMPTY_DATA,
  settings: { appearance: 'dark', board: 'korall', sound: 'low', timeControl: '10', weeklyGoal: 5, reportSeen: '2026-03-09', profile: { experience: 'sometimes', test: null } },
  ratings: { puzzles: newRating(1234), bots: newRating(1000), themes: { fork: newRating(1300) } },
  attempts: [attempt('a', 1), attempt('b', 2)],
  reviews: [
    { id: 'endgame:lucena', kind: 'endgame', endgame: 'lucena', step: 0, due: 6 },
    { id: 'line:italiensk/hoved', kind: 'line', opening: 'italiensk', line: 'hoved', step: 1, due: 5 },
  ],
  imports: [{ id: 'mitt', time: 4, white: 'Hvit', black: 'Svart', color: 'b', result: '0-1', moves: ['e2e4', 'e7e5'], mistakesSaved: true }],
  records: { puzzleStreak: 12 },
  lessons: [{ id: 'gaffel', time: 3, firstTry: 3, tasks: 4 }],
  sessionDays: ['2026-12-27'],
};

describe('storage', () => {
  it('starts empty', async () => {
    expect(await createDexieStorage('empty').load()).toEqual(EMPTY_DATA);
  });

  it('keeps everything between visits', async () => {
    const storage = createDexieStorage('visits');
    await storage.save('settings', FULL.settings);
    await storage.save('ratings', FULL.ratings);
    await storage.save('sessionDays', FULL.sessionDays);
    for (const item of [...FULL.attempts].reverse()) await storage.put('attempts', item);
    for (const review of FULL.reviews) await storage.put('reviews', review);
    await storage.put('imports', FULL.imports[0]!);
    await storage.save('records', FULL.records);
    await storage.put('reviews', { ...FULL.reviews[0]!, id: 'gone' });
    await storage.remove('reviews', 'gone');
    await storage.put('lessons', FULL.lessons[0]!);
    expect(await createDexieStorage('visits').load()).toEqual(FULL);
  });

  it('replaces everything on import', async () => {
    const storage = createDexieStorage('import');
    await storage.put('attempts', attempt('old', 9));
    await storage.replaceAll(FULL);
    expect(await storage.load()).toEqual(FULL);
  });
});

const damaged = (data: object) => JSON.stringify({ app: 'sjakktrener', version: 1, data: { ...FULL, ...data } });

describe('backup', () => {
  it('survives a round trip', () => {
    expect(readBackup(createBackup(FULL))).toEqual(FULL);
  });

  it('fills in settings from before they existed', () => {
    const { appearance, board, profile } = FULL.settings;
    const settings = { appearance, board, profile };
    expect(readBackup(damaged({ settings })).settings).toEqual({ ...EMPTY_DATA.settings, ...settings });
  });

  it('leaves out the session that is going on', () => {
    const session = { day: '2026-12-27', index: 2 } as Session;
    expect(readBackup(createBackup({ ...FULL, session })).session).toBeNull();
  });

  it.each([
    ['not JSON', 'hei', /gyldig JSON/],
    ['another file', '{"a":1}', /ikke en sikkerhetskopi/],
    ['a newer version', JSON.stringify({ app: 'sjakktrener', version: 99, data: {} }), /nyere versjon/],
    ['an unknown theme', damaged({ ratings: { ...FULL.ratings, themes: { tull: newRating(900) } } }), /skadet/],
    ['a game without moves', damaged({ currentGame: { botId: 'ella', color: 'w', helped: false } }), /skadet/],
    ['a review without a puzzle', damaged({ reviews: [{ id: 'puzzle:x', kind: 'puzzle', step: 0, due: 5 }] }), /skadet/],
    ['an unknown time control', damaged({ settings: { ...FULL.settings, timeControl: '1' } }), /skadet/],
    ['records that are not numbers', damaged({ records: { puzzleStreak: 'ti' } }), /skadet/],
    ['a pasted game without moves', damaged({ imports: [{ id: 'x', time: 1, white: 'a', black: 'b' }] }), /skadet/],
    ['a broken profile', damaged({ settings: { ...FULL.settings, profile: 'x' } }), /skadet/],
    ['damaged ratings', JSON.stringify({ app: 'sjakktrener', version: 1, data: { ratings: { puzzles: 5 } } }), /skadet/],
  ])('refuses %s', (_, text, message) => {
    expect(() => readBackup(text)).toThrow(message);
  });
});
