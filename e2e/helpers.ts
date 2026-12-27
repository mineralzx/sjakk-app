import { Chess } from 'chess.js';
import { expect, test, type Page } from '@playwright/test';

export const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`);

export async function tapMove(page: Page, from: string, to: string) {
  for (const name of [from, to]) {
    if (test.info().project.use.hasTouch) await square(page, name).tap();
    else await square(page, name).click();
  }
}

const rating = (value: number) => ({ rating: value, deviation: 80, volatility: 0.06 });

/** What the app saves, for a player who has taken the level test. */
export function player(level: number, more: Record<string, unknown> = {}) {
  return {
    settings: {
      appearance: 'light', board: 'hav',
      profile: { experience: 'sometimes', test: { rating: level, uncertainty: 150, strengths: ['fork', 'mateIn1'], weaknesses: ['pin', 'endgame'] } },
    },
    ratings: { puzzles: rating(level), bots: rating(level - 200), themes: { fork: rating(level + 50), pin: rating(level - 150) } },
    ...more,
  };
}

/** Puts saved data in the browser, as if the player had used the app before. */
export async function seed(page: Page, single: Record<string, unknown>, lists: Record<string, object[]> = {}) {
  await page.goto('./');
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.evaluate(async ([single, lists]) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('sjakktrener');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction([...db.objectStoreNames], 'readwrite');
    for (const [key, value] of Object.entries(single)) transaction.objectStore('single').put({ key, value });
    for (const [name, items] of Object.entries(lists)) for (const item of items) transaction.objectStore(name).put(item);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  }, [single, lists] as const);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
}

/** Fails the test on errors in the page or files that are missing. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => response.status() >= 400 && errors.push(`${response.status()} ${response.url()}`));
  return errors;
}

export const yourTurn = (page: Page) => expect(page.getByText('Din tur')).toBeVisible({ timeout: 15_000 });

/** Plays the first legal move. Asks for the position, because the pieces are still moving just after the bot's move. */
export async function playAnyMove(page: Page) {
  const game = new Chess((await page.getByRole('group', { name: 'Sjakkbrett' }).getAttribute('data-fen'))!);
  const move = game.moves({ verbose: true }).find((m) => !m.promotion)!;
  await tapMove(page, move.from, move.to);
}
