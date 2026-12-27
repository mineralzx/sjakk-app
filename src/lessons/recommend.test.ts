import { describe, expect, it } from 'vitest';
import { newRating } from '../adaptive/glicko2.ts';
import { EMPTY_DATA, type AppData } from '../storage/index.ts';
import { nextLesson } from './recommend.ts';
import type { Course, Lesson } from './types.ts';

const lesson = (id: string, level: number, theme?: Lesson['theme']) => ({ id, level, theme }) as Lesson;
const COURSES = [
  { id: 'regler', lessons: [lesson('brikkene', 300), lesson('sjakk', 350)] },
  { id: 'taktikk', lessons: [lesson('gaffel', 700, 'fork'), lesson('binding', 1000, 'pin')] },
  { id: 'sluttspill', lessons: [lesson('lucena', 1600)] },
] as Course[];

const player = (rating: number, more: Partial<AppData> = {}): AppData =>
  ({ ...EMPTY_DATA, ratings: { ...EMPTY_DATA.ratings, puzzles: newRating(rating) }, ...more });
const finished = (...ids: string[]) => ids.map((id) => ({ id, time: 1, firstTry: 3, tasks: 3 }));
const next = (data: AppData) => nextLesson(data, COURSES)?.id;

describe('nextLesson', () => {
  it('starts with the rules for those who do not know them', () => {
    const settings = { ...EMPTY_DATA.settings, profile: { experience: 'none' as const, test: null } };
    expect(next(player(450, { settings }))).toBe('brikkene');
    expect(next(player(450, { settings, lessons: finished('brikkene') }))).toBe('sjakk');
    expect(next(player(450, { settings, lessons: finished('brikkene', 'sjakk') }))).toBe('gaffel');
  });

  it('follows the level and skips the rules', () => {
    expect(next(player(600))).toBe('gaffel');
    expect(next(player(1700))).toBe('lucena');
  });

  it('prefers weak themes', () => {
    expect(next(player(760))).toBe('gaffel');
    const ratings = { ...EMPTY_DATA.ratings, puzzles: newRating(760), themes: { pin: newRating(500) } };
    expect(next(player(760, { ratings }))).toBe('binding');
  });

  it('ends when everything is done', () => {
    expect(next(player(900, { lessons: finished('brikkene', 'sjakk', 'gaffel', 'binding', 'lucena') }))).toBeUndefined();
  });
});
