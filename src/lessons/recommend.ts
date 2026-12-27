import { weakestThemes } from '../adaptive/ratings.ts';
import type { AppData } from '../storage/index.ts';
import { COURSES, RULES_COURSE } from './courses.ts';
import type { Course, Lesson } from './types.ts';

const WEAK_THEMES = 3;
/** A lesson on a weak theme wins over one that is this much closer to the player's level. */
const WEAK_BONUS = 300;

/** The unfinished lesson that fits best, or null when all are done. Beginners take the rules in order. */
export function nextLesson(
  { settings, ratings, lessons }: Pick<AppData, 'settings' | 'ratings' | 'lessons'>, courses: Course[] = COURSES,
): Lesson | null {
  const done = new Set(lessons.map(({ id }) => id));
  const left = (course: Course) => course.lessons.filter(({ id }) => !done.has(id));

  const rules = courses.filter(({ id }) => id === RULES_COURSE).flatMap(left);
  if (settings.profile?.experience === 'none' && rules[0]) return rules[0];

  const weak = weakestThemes(ratings).slice(0, WEAK_THEMES);
  const distance = ({ level, theme }: Lesson) =>
    Math.abs(level - ratings.puzzles.rating) - (theme && weak.includes(theme) ? WEAK_BONUS : 0);
  const rest = courses.filter(({ id }) => id !== RULES_COURSE).flatMap(left);
  return rest.sort((a, b) => distance(a) - distance(b))[0] ?? rules[0] ?? null;
}
