import { TIME_CONTROLS } from '../play/clock.ts';
import { THEMES } from '../puzzles/themes.ts';
import { EMPTY_DATA, type AppData } from './types.ts';

const APP = 'sjakktrener';
const VERSION = 1;

export function createBackup(data: AppData): string {
  return JSON.stringify({ app: APP, version: VERSION, data: { ...data, session: null } });
}

/** Reads a backup file. Throws a message in Norwegian if it cannot be used. */
export function readBackup(text: string): AppData {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('Filen er ikke en gyldig JSON-fil.');
  }
  if (!isObject(file) || file.app !== APP || !isObject(file.data)) {
    throw new Error('Filen er ikke en sikkerhetskopi fra denne appen.');
  }
  if (typeof file.version !== 'number' || file.version > VERSION) {
    throw new Error('Filen er laget av en nyere versjon av appen. Oppdater appen først.');
  }
  const data = { ...EMPTY_DATA, ...file.data, session: null } as AppData;
  // Copies made before a setting existed.
  if (isObject(data.settings)) data.settings = { ...EMPTY_DATA.settings, ...data.settings };
  if (!isValid(data)) throw new Error('Filen er skadet og kan ikke brukes.');
  return data;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isList = (value: unknown, of: 'string' | 'number'): value is unknown[] =>
  Array.isArray(value) && value.every((item) => typeof item === of);
const isRating = (value: unknown) =>
  isObject(value) && [value.rating, value.deviation, value.volatility].every((n) => Number.isFinite(n));

function isValid(data: AppData): boolean {
  const themeIds = new Set<string>(THEMES.map(({ id }) => id));
  const isThemes = (value: unknown) => isList(value, 'string') && value.every((id) => themeIds.has(id as string));
  const isGame = (value: unknown) => isObject(value) && typeof value.botId === 'string' && isList(value.moves, 'string');
  const { settings } = data;
  const test = settings?.profile?.test;
  const lists = [data.attempts, data.reviews, data.lessons, data.games, data.imports];
  return (
    isObject(settings) &&
    (settings.profile === null || isObject(settings.profile)) &&
    TIME_CONTROLS.some(({ id }) => id === settings.timeControl) && Number.isFinite(settings.weeklyGoal) &&
    (!test || (Number.isFinite(test.rating) && isThemes(test.strengths) && isThemes(test.weaknesses))) &&
    isObject(data.ratings) &&
    isRating(data.ratings.puzzles) &&
    isRating(data.ratings.bots) &&
    isObject(data.ratings.themes) &&
    Object.entries(data.ratings.themes).every(([id, rating]) => themeIds.has(id) && isRating(rating)) &&
    lists.every((list) => Array.isArray(list) && list.every((item) => isObject(item) && typeof item.id === 'string')) &&
    data.attempts.every(({ time, ratingAfter, themes }) => Number.isFinite(time) && Number.isFinite(ratingAfter) && isThemes(themes)) &&
    data.lessons.every(({ time, firstTry, tasks }) => [time, firstTry, tasks].every(Number.isFinite)) &&
    data.games.every((game) => Number.isFinite(game.time) && Number.isFinite(game.ratingAfter) && isGame(game)) &&
    data.imports.every(({ time, white, black, moves }) => Number.isFinite(time) && isList([white, black], 'string') && isList(moves, 'string')) &&
    isObject(data.records) && Number.isFinite(data.records.puzzleStreak) &&
    (data.currentGame === null || isGame(data.currentGame)) &&
    data.reviews.every((r) => Number.isFinite(r.due) && (r.kind === 'line'
      ? typeof r.opening === 'string' && typeof r.line === 'string'
      : r.kind === 'endgame' ? typeof r.endgame === 'string'
      : isObject(r.puzzle) && typeof r.puzzle.fen === 'string' && isList(r.puzzle.moves, 'string') && isThemes(r.puzzle.themes))) &&
    isList(data.sessionDays, 'string')
  );
}
