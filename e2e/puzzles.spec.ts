import { expect, test, type Page } from '@playwright/test';
import { player, seed, square, tapMove, watchErrors } from './helpers.ts';

const index = {
  source: '', license: 'CC0-1.0', total: 1,
  buckets: [{ min: 400, max: 500, file: '0400.json', count: 1, themes: { mateIn1: 1 } }],
};

const FORK = {
  id: 'fork1',
  fen: 'Q1b2r1k/p2np2p/5bp1/q7/5P2/4B3/PPP3PP/2KR1B1R w - - 1 17',
  moves: ['d1d7', 'a5e1', 'd7d1', 'e1e3', 'c1b1', 'e3b6'],
  rating: 450, themes: ['fork'],
};
const TWO_MATES = {
  id: 'mates1', fen: '6k1/5ppp/p7/8/8/8/2R5/1R4K1 b - - 0 1', moves: ['a6a5', 'b1b8'],
  rating: 450, themes: ['mateIn1', 'backRankMate'],
};
const PROMOTION = {
  id: 'promo1', fen: '8/P6k/8/8/8/8/6p1/6K1 b - - 0 1', moves: ['h7g7', 'a7a8q'],
  rating: 450, themes: ['endgame'],
};

/** Serves one known puzzle, so the test knows the solution. */
async function open(page: Page, puzzle: object) {
  await page.route('**/puzzles/index.json', (route) => route.fulfill({ json: index }));
  await page.route('**/puzzles/0400.json', (route) => route.fulfill({ json: [puzzle] }));
  await page.goto('./#/puzzles/anbefalt');
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
}

test('solves a puzzle of several moves by tapping', async ({ page }) => {
  await open(page, FORK);
  await tapMove(page, 'a5', 'e1');
  await expect(page.getByText('Riktig, fortsett')).toBeVisible();
  await tapMove(page, 'e1', 'e3');
  await expect(square(page, 'b1').locator('[data-piece="wK"]')).toBeVisible();
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
  await tapMove(page, 'e3', 'b6');
  await expect(page.getByText('Riktig!')).toBeVisible();
  await expect(page.getByText('Gaffel.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neste puzzle' })).toBeEnabled();
});

test('moves by drag and drop', async ({ page }) => {
  await open(page, TWO_MATES);
  const from = (await square(page, 'c2').boundingBox())!;
  const to = (await square(page, 'c8').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  // c2c8 is not the listed solution, but it is also mate.
  await expect(page.getByText('Riktig!')).toBeVisible();
});

test('moves by dragging with a finger', async ({ page }) => {
  test.skip(!test.info().project.use.hasTouch, 'Needs a touch screen');
  await open(page, TWO_MATES);
  const from = (await square(page, 'b1').boundingBox())!;
  const to = (await square(page, 'b8').boundingBox())!;
  const x = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  const endY = to.y + to.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
  await touch('touchStart', startY);
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', startY + ((endY - startY) * step) / 10);
    await page.waitForTimeout(20);
  }
  await touch('touchEnd');
  await expect(page.getByText('Riktig!')).toBeVisible();
});

test('explains a wrong move and lets the player try again', async ({ page }) => {
  await open(page, TWO_MATES);
  await tapMove(page, 'b1', 'b7');
  await expect(page.getByText('Tb7 er ikke trekket')).toBeVisible();
  await expect(square(page, 'b1').locator('[data-piece="wR"]')).toBeVisible();
  await tapMove(page, 'b1', 'b8');
  await expect(page.getByText('Løst etter flere forsøk')).toBeVisible();
});

test('gives a hint in two steps', async ({ page }) => {
  await open(page, TWO_MATES);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText('Flytt brikken som er markert')).toBeVisible();
  await page.getByRole('button', { name: 'Mer hint' }).click();
  await expect(page.getByText('Flytt den til det andre markerte feltet')).toBeVisible();
  await tapMove(page, 'b1', 'b8');
  await expect(page.getByText('Løst med hint')).toBeVisible();
});

test('shows the solution move by move', async ({ page }) => {
  await open(page, FORK);
  await page.getByRole('button', { name: 'Vis løsning' }).click();
  await expect(page.getByText('Her er løsningen')).toBeVisible();
  await expect(square(page, 'e1').locator('[data-piece="bQ"]')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Neste trekk' }).click();
  await expect(square(page, 'b6').locator('[data-piece="bQ"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neste trekk' })).toBeDisabled();
});

test('asks which piece a pawn becomes', async ({ page }) => {
  await open(page, PROMOTION);
  await tapMove(page, 'a7', 'a8');
  await page.getByRole('button', { name: 'Dronning' }).click();
  await expect(page.getByText('Riktig!')).toBeVisible();
});

test('works with the real puzzle files, from a subfolder', async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page, player(1500));
  await page.getByRole('link', { name: 'Puzzles', exact: true }).click();
  await page.getByRole('link', { name: /Gaffel/ }).click();
  await page.getByRole('button', { name: 'Vis løsning' }).click();
  await expect(page.getByText(/Gaffel/).last()).toBeVisible();
  const rating = Number((await page.getByText(/Vanskelighetsgrad \d+/).textContent())!.match(/Vanskelighetsgrad (\d+)/)![1]);
  // The fork rating is 1550, so 75 % of the puzzles solved means about 1360.
  expect(Math.abs(rating - 1360)).toBeLessThan(60);
  expect(errors).toEqual([]);
});

test('brings a failed puzzle back the next day', async ({ page }) => {
  await open(page, TWO_MATES);
  await page.getByRole('button', { name: 'Vis løsning' }).click();
  await page.goto('./#/puzzles/repeter');
  await expect(page.getByText('Ingenting å repetere nå')).toBeVisible();
  await page.clock.install({ time: Date.now() + 24 * 60 * 60 * 1000 });
  await page.goto('./#/puzzles');
  await page.reload();
  await expect(page.getByText('1 puzzle er klar i dag')).toBeVisible();
  await page.getByRole('link', { name: /Repeter feil/ }).click();
  await expect(square(page, 'c2').locator('[data-piece="wR"]')).toBeVisible();
});

test('says so when the puzzles cannot be loaded, and can retry', async ({ page }) => {
  await page.route('**/puzzles/index.json', (route) => route.abort());
  await page.goto('./#/puzzles/anbefalt');
  await expect(page.getByText(/Fikk ikke hentet puzzles/)).toBeVisible();
  await page.unroute('**/puzzles/index.json');
  await page.getByRole('button', { name: 'Prøv igjen' }).click();
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
});

test('fits the screen without sideways scrolling', async ({ page }) => {
  await open(page, FORK);
  const { scrollWidth, clientWidth } = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return { scrollWidth, clientWidth };
  });
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  const actions = (await page.getByRole('button', { name: 'Vis løsning' }).boundingBox())!;
  expect(actions.y + actions.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test('counts how many puzzles the player solves in a row, and keeps the record', async ({ page }) => {
  await page.route('**/puzzles/index.json', (route) => route.fulfill({ json: { ...index, buckets: [{ ...index.buckets[0], count: 9 }] } }));
  await page.route('**/puzzles/0400.json', (route) => route.fulfill({ json: Array.from({ length: 9 }, (_, i) => ({ ...TWO_MATES, id: `mates${i}` })) }));
  await page.goto('./#/puzzles');
  await page.getByRole('link', { name: /Puzzle-rekke/ }).click();
  await expect(page.getByText('Du har ingen rekord ennå')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  for (let solved = 1; solved <= 2; solved++) {
    await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
    await tapMove(page, 'b1', 'b8');
    await expect(page.getByText('Neste blir litt vanskeligere.')).toBeVisible();
    await expect(page.locator('.streak-tag')).toHaveText(String(solved)); // The next puzzle comes by itself.
  }
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
  await tapMove(page, 'b1', 'b7');
  await expect(page.getByText('Der stoppet rekken.')).toBeVisible();
  await expect(page.getByText('Ny rekord: 2!')).toBeVisible();

  await page.goto('./#/puzzles');
  await page.reload();
  await expect(page.getByText('Rekorden din er 2 på rad')).toBeVisible();
});
