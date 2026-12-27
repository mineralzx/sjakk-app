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

/** Reads the pieces from the board, so the test can choose legal moves. */
async function readBoard(page: Page, turn: 'w' | 'b'): Promise<Chess> {
  const cells = await page.locator('[data-square]').evaluateAll((elements) =>
    elements.map((el) => [el.getAttribute('data-square')!, el.querySelector('[data-piece]')?.getAttribute('data-piece') ?? ''] as const));
  const game = new Chess(undefined);
  game.clear();
  for (const [name, piece] of cells) {
    if (piece) game.put({ type: piece[1]!.toLowerCase() as 'p', color: piece[0] as 'w' }, name as 'a1');
  }
  game.setTurn(turn);
  return game;
}

/** Plays the first legal move on the board. */
export async function playAnyMove(page: Page, color: 'w' | 'b') {
  const game = await readBoard(page, color);
  const move = game.moves({ verbose: true }).find((m) => !m.promotion && !m.isKingsideCastle() && !m.isQueensideCastle())!;
  await tapMove(page, move.from, move.to);
}
