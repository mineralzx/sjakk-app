import { THEMES } from '../puzzles/themes.ts';
import { EMPTY_DATA, type AppData } from './types.ts';

const APP = 'sjakktrener';
const VERSION = 1;

export function createBackup(data: AppData): string {
  return JSON.stringify({ app: APP, version: VERSION, data });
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
  const data = { ...EMPTY_DATA, ...file.data } as AppData;
  if (!isValid(data)) throw new Error('Filen er skadet og kan ikke brukes.');
  return data;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isRating = (value: unknown) =>
  isObject(value) && [value.rating, value.deviation, value.volatility].every((n) => Number.isFinite(n));

function isValid(data: AppData): boolean {
  const themeIds = new Set<string>(THEMES.map(({ id }) => id));
  const lists = [data.attempts, data.reviews, data.lessons, data.games];
  return (
    isObject(data.settings) &&
    isObject(data.ratings) &&
    isRating(data.ratings.puzzles) &&
    isRating(data.ratings.bots) &&
    isObject(data.ratings.themes) &&
    Object.entries(data.ratings.themes).every(([id, rating]) => themeIds.has(id) && isRating(rating)) &&
    lists.every((list) => Array.isArray(list) && list.every((item) => isObject(item) && typeof item.id === 'string')) &&
    data.attempts.every(({ time, ratingAfter }) => Number.isFinite(time) && Number.isFinite(ratingAfter)) &&
    data.games.every(({ time, moves }) => Number.isFinite(time) && Array.isArray(moves)) &&
    data.reviews.every((r) => Number.isFinite(r.due) && (r.kind === 'line' || (isObject(r.puzzle) && Array.isArray(r.puzzle.moves)))) &&
    Array.isArray(data.sessionDays)
  );
}
