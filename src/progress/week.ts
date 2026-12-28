import { dayKey } from '../app/store.ts';
import { THEMES, type ThemeId } from '../puzzles/themes.ts';
import type { AppData } from '../storage/index.ts';

const midnight = (time: number, days: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
};

/** Midnight on the Monday of the week, or of a week before or after it. */
export function weekStart(time: number, weeks = 0): number {
  const weekday = (new Date(time).getDay() + 6) % 7; // Monday is 0.
  return midnight(time, weeks * 7 - weekday);
}

/** For each day from Monday: is there a finished session? */
export function sessionDaysIn(sessionDays: string[], start: number): boolean[] {
  return Array.from({ length: 7 }, (_, day) => sessionDays.includes(dayKey(midnight(start, day))));
}

export interface ThemeScore {
  theme: ThemeId;
  solved: number;
  tried: number;
}

export interface WeekReport {
  /** Monday to Sunday. */
  days: boolean[];
  solved: number;
  tried: number;
  /** Change in puzzle rating. Null without anything to compare. */
  change: number | null;
  games: { won: number; drawn: number; lost: number };
  lessons: number;
  /** The theme that went best, and the one to practise. Null when there is too little to say. */
  best: ThemeScore | null;
  weakest: ThemeScore | null;
}

/** Fewer tries than this say nothing about a theme. */
const MIN_TRIES = 3;
/** Above this there is nothing to worry about. */
const GOOD = 0.75;

export function weekReport({ attempts, games, lessons, sessionDays }: Pick<AppData, 'attempts' | 'games' | 'lessons' | 'sessionDays'>, start: number): WeekReport {
  const end = weekStart(start, 1);
  const inWeek = <T extends { time: number }>(items: T[]) => items.filter(({ time }) => time >= start && time < end);
  const all = inWeek(attempts);
  // The level test and the streak are no measure of what the player masters: they go on until it is too hard.
  const training = all.filter(({ source }) => source === 'training' || source === 'review');
  const before = attempts.findLast(({ time }) => time < start) ?? all[0];
  const played = inWeek(games);
  const count = (score: number) => played.filter((game) => game.score === score).length;

  const scores = THEMES.map(({ id }): ThemeScore => {
    const own = training.filter(({ themes }) => themes.includes(id));
    return { theme: id, solved: own.filter(({ result }) => result === 'solved').length, tried: own.length };
  }).filter(({ tried }) => tried >= MIN_TRIES).sort((a, b) => share(b) - share(a) || b.tried - a.tried);
  const [best, weakest] = [scores[0], scores.at(-1)];
  return {
    days: sessionDaysIn(sessionDays, start),
    solved: training.filter(({ result }) => result === 'solved').length,
    tried: training.length,
    change: all.length && before ? all.at(-1)!.ratingAfter - before.ratingAfter : null,
    games: { won: count(1), drawn: count(0.5), lost: count(0) },
    lessons: inWeek(lessons).length,
    best: best && share(best) >= GOOD ? best : null,
    weakest: weakest && share(weakest) < GOOD ? weakest : null,
  };
}

const share = ({ solved, tried }: ThemeScore) => solved / tried;

export const isEmpty = ({ days, tried, games, lessons }: WeekReport) =>
  !days.some(Boolean) && !tried && !lessons && !(games.won + games.drawn + games.lost);

/** The report for last week, until the player has opened it. */
export function hasNewReport(data: AppData, now: number): boolean {
  const last = weekStart(now, -1);
  return data.settings.reportSeen !== dayKey(last) && !isEmpty(weekReport(data, last));
}

export const GOALS = [2, 3, 4, 5, 6, 7];

/** A little more after a good week, and something within reach after a bad one. */
export function suggestedGoal(goal: number, done: number): number {
  return done >= goal ? Math.min(7, goal + 1) : Math.max(2, Math.min(goal, done + 1));
}
