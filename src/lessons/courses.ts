import endgames from '../content/lessons/sluttspill.json';
import mates from '../content/lessons/matt.json';
import middlegame from '../content/lessons/midtspill.json';
import rules from '../content/lessons/regler.json';
import opening from '../content/lessons/tidligspill.json';
import tactics from '../content/lessons/taktikk.json';
import type { Course, Lesson } from './types.ts';

export const RULES_COURSE = 'regler';

/** In the order they are shown. */
export const COURSES = [rules, opening, tactics, mates, middlegame, endgames] as Course[];
export const LESSONS: Lesson[] = COURSES.flatMap(({ lessons }) => lessons);

export const getLesson = (id: string): Lesson | undefined => LESSONS.find((lesson) => lesson.id === id);
export const getCourseOf = (id: string): Course | undefined =>
  COURSES.find(({ lessons }) => lessons.some((lesson) => lesson.id === id));
