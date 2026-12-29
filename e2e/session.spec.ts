import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { playAnyMove, player, seed, tapMove, watchErrors, yourTurn } from './helpers.ts';

/** After a reload it would answer instead of the puzzles made up here. It has its own tests in offline.spec.ts. */
test.use({ serviceWorkers: 'block' });

const MATE = {
  fen: '6k1/5ppp/p7/8/8/8/2R5/1R4K1 b - - 0 1', moves: ['a6a5', 'b1b8'], rating: 950, themes: ['mateIn1', 'backRankMate'],
};
const NEW_PUZZLES = Array.from({ length: 20 }, (_, i) => ({ ...MATE, id: `new${i}` }));
const INDEX = {
  source: '', license: 'CC0-1.0', total: 20,
  buckets: [{ min: 900, max: 1000, file: '0900.json', count: 20, themes: { mateIn1: 20, fork: 20, pin: 20 } }],
};
const DUE = { id: 'puzzle:old', kind: 'puzzle', puzzle: { ...MATE, id: 'old' }, step: 0, due: 0 };

/** With all lessons finished, the session is the same whatever the courses contain. */
const COURSES = 'src/content/lessons';
const FINISHED = readdirSync(COURSES)
  .flatMap((file) => JSON.parse(readFileSync(`${COURSES}/${file}`, 'utf8')).lessons as { id: string }[])
  .map(({ id }) => ({ id, time: 1, firstTry: 3, tasks: 3 }));

async function servePuzzles(page: Page) {
  await page.route('**/puzzles/index.json', (route) => route.fulfill({ json: INDEX }));
  await page.route('**/puzzles/0900.json', (route) => route.fulfill({ json: NEW_PUZZLES.map((p) => ({ ...p, themes: ['mateIn1', 'fork', 'pin'] })) }));
}

async function solve(page: Page) {
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
  await tapMove(page, 'b1', 'b8');
  await expect(page.getByText('Riktig!')).toBeVisible();
}

test('goes through a session, from home to the last screen', async ({ page }) => {
  const errors = watchErrors(page);
  await servePuzzles(page);
  await seed(page, player(1000), { reviews: [DUE], lessons: FINISHED });
  await expect(page.getByRole('heading', { name: 'Dagens økt' })).toBeVisible();
  await expect(page.getByText('1 puzzle å repetere')).toBeVisible();
  await expect(page.getByText('5 nye puzzles')).toBeVisible();
  await expect(page.getByText(/^Stilling: /)).toBeVisible();

  await page.getByRole('link', { name: 'Start økten' }).click();
  await expect(page.getByText('Repetisjon')).toBeVisible();
  await solve(page);
  await page.getByRole('button', { name: 'Neste puzzle' }).click();

  // Leaves after the result is saved, and comes back to the next puzzle.
  await expect(page.getByRole('heading', { name: 'Puzzle 2 av 6' })).toBeVisible();
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Puzzle 2 av 6' })).toBeVisible();
  await page.getByRole('button', { name: 'Vis løsning' }).click();
  await page.getByRole('link', { name: 'Hjem', exact: true }).click();
  await page.getByRole('link', { name: 'Fortsett økten' }).click();

  for (let number = 3; number <= 6; number++) {
    await expect(page.getByRole('heading', { name: `Puzzle ${number} av 6` })).toBeVisible();
    await solve(page);
    await page.getByRole('button', { name: number === 6 ? 'Videre til stillingen' : 'Neste puzzle' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Spill stillingen' })).toBeVisible();
  await page.getByRole('button', { name: 'Hopp over' }).click();

  await expect(page.getByRole('heading', { name: 'Ferdig for i dag' })).toBeVisible();
  await expect(page.getByText('5 av 6', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Rating \d+ \([+−±]\d+\)$/)).toBeVisible();
  await expect(page.getByText('1 puzzle er klar til repetisjon.')).toBeVisible();

  await page.getByRole('link', { name: 'Til hjem' }).click();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Ta en økt til' })).toBeVisible();
  await expect(page.getByText('dag på rad')).toBeVisible();
  expect(errors).toEqual([]);
});

test('repeats an opening line before the new puzzles', async ({ page }) => {
  const { id: opening, lines } = JSON.parse(readFileSync('src/content/openings/italiensk.json', 'utf8'));
  const { id: line, moves } = lines[0] as { id: string; moves: { move: string }[] };
  await servePuzzles(page);
  await seed(page, player(1000), { reviews: [{ id: `line:${opening}/${line}`, kind: 'line', opening, line, step: 0, due: 0 }], lessons: FINISHED });
  await expect(page.getByText('Åpning: Italiensk')).toBeVisible();
  await page.getByRole('link', { name: 'Start økten' }).click();
  for (let i = 0; i < moves.length; i += 2) {
    const [from, to] = [moves[i]!.move.slice(0, 2), moves[i]!.move.slice(2, 4)];
    // The opponent has answered when the last move is marked and the player's piece is still there.
    await expect(page.locator(`[data-square="${from}"] [data-piece^="w"]`)).toBeVisible();
    if (i > 0) await expect(page.locator(`[data-square="${moves[i - 1]!.move.slice(2, 4)}"] [data-piece^="b"]`)).toBeVisible();
    await tapMove(page, from, to);
  }
  await page.getByRole('button', { name: 'Neste puzzle' }).click();
  await expect(page.getByRole('heading', { name: 'Puzzle 1 av 6' })).toBeVisible();
});

/** To the end of the session, without the puzzles. */
async function openLastStep(page: Page, button: string, single: Record<string, unknown> = {}) {
  await page.route('**/puzzles/index.json', (route) => route.abort());
  await seed(page, player(1000, single), { lessons: FINISHED });
  await page.getByRole('link', { name: 'Start økten' }).click();
  await page.getByRole('button', { name: button }).click();
}

test('plays on from a position, and sees how it went', async ({ page }) => {
  await openLastStep(page, 'Videre til stillingen');
  await expect(page.getByText('En springer mer')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Trekk 1 av 10')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await yourTurn(page);
    await playAnyMove(page);
  }
  await expect(page.getByText('Trekk 3 av 10')).toBeVisible();

  // Leaves in the middle, closes the app, and comes back to the same position.
  await page.getByRole('link', { name: 'Hjem', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Du er på del 7 av 7')).toBeVisible();
  await page.getByRole('link', { name: 'Fortsett økten' }).click();
  await expect(page.getByText('Trekk 3 av 10')).toBeVisible();
  await yourTurn(page);
  await page.getByRole('button', { name: 'Avslutt her' }).click();

  await expect(page.getByText(/^Vinnersjansen din gikk fra omtrent \d+ % til \d+ %\.$/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Fullfør økten' }).click();
  await expect(page.getByRole('heading', { name: 'Ferdig for i dag' })).toBeVisible();
  await expect(page.getByText('Stilling spilt')).toBeVisible();
});

test('goes on with a session after midnight, and counts it for the day it started', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 12, 23, 50) });
  await openLastStep(page, 'Videre til stillingen');
  await page.getByRole('button', { name: 'Start' }).click();
  await yourTurn(page);
  await playAnyMove(page);
  await expect(page.getByText('Trekk 2 av 10')).toBeVisible();
  await yourTurn(page);

  await page.clock.setSystemTime(new Date(2026, 2, 13, 0, 10));
  await page.reload();
  await expect(page.getByText('Trekk 2 av 10')).toBeVisible();
  await yourTurn(page);
  await page.getByRole('button', { name: 'Avslutt her' }).click();
  await page.getByRole('button', { name: 'Fullfør økten' }).click({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Ferdig for i dag' })).toBeVisible();

  // The new day has its own session. The one before counts as Thursday.
  await page.getByRole('link', { name: 'Til hjem' }).click();
  await expect(page.getByRole('link', { name: 'Start økten' })).toBeVisible();
  await page.goto('./#/fremgang/uke');
  await expect(page.getByLabel('torsdag: økt fullført')).toBeVisible();
  await expect(page.getByLabel('fredag: ingen økt')).toBeVisible();
});

test('starts a new session the next morning', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 12, 23, 50) });
  await openLastStep(page, 'Videre til stillingen');
  await expect(page.getByRole('heading', { name: 'Spill stillingen' })).toBeVisible();
  await page.clock.setSystemTime(new Date(2026, 2, 13, 8));
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByRole('link', { name: 'Start økten' })).toBeVisible();
});

test('has a whole game the next time, and reviews it', async ({ page }) => {
  await openLastStep(page, 'Videre til partiet', { sessionDays: ['2026-01-01'] });
  await expect(page.getByText(/^Et helt parti mot /)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await yourTurn(page);
  await playAnyMove(page);
  await yourTurn(page);

  // A phone may close the app during a long game. Then the player goes on where they were.
  await page.reload();
  await yourTurn(page);
  await page.getByRole('button', { name: 'Gi opp' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Gi opp' }).click();
  await expect(page.getByText('Du tapte')).toBeVisible();
  await page.getByRole('button', { name: 'Gransk partiet' }).click();
  await expect(page.getByText('Din presisjon')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Fullfør økten' }).click();
  await expect(page.getByText(/^Parti mot /)).toBeVisible();
  await expect(page.getByText('Du tapte')).toBeVisible();
});

test('says so when the puzzles cannot be loaded, and can retry', async ({ page }) => {
  await seed(page, player(1000), { lessons: FINISHED });
  await page.route('**/puzzles/index.json', (route) => route.abort());
  await page.goto('./#/okt');
  await expect(page.getByText('Fikk ikke hentet puzzles')).toBeVisible();
  await page.unroute('**/puzzles/index.json');
  await page.getByRole('button', { name: 'Prøv igjen' }).click();
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();
});

test('gets everything back from a copy after the data is deleted', async ({ page }) => {
  const time = new Date(2026, 2, 12, 12).getTime();
  const attempt = { id: 'a1', time, puzzleId: 'old', puzzleRating: 950, themes: ['fork'], result: 'solved', source: 'training', ratingAfter: 1234 };
  await seed(page, player(1234), { attempts: [attempt], reviews: [DUE] });
  await page.goto('./#/fremgang');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Last ned kopi' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^sjakktrener-\d{4}-\d\d-\d\d\.json$/);
  const copy = await download.path();

  await page.evaluate(() => new Promise((resolve) => (indexedDB.deleteDatabase('sjakktrener').onsuccess = resolve)));
  await page.reload();
  await expect(page.getByText('Ingenting å vise ennå')).toBeVisible();

  const file = page.locator('input[type="file"]');
  await file.setInputFiles({ name: 'feil.json', mimeType: 'application/json', buffer: Buffer.from('{"a": 1}') });
  await expect(page.getByText('Filen er ikke en sikkerhetskopi fra denne appen.')).toBeVisible();

  await file.setInputFiles(copy);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('row', { name: 'Rating Ingen 1234' })).toBeVisible();
  await expect(dialog.getByRole('row', { name: 'Sist brukt Aldri 12. mars 2026' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Bytt ut' }).click();
  await expect(page.getByText('Fremgangen er hentet inn')).toBeVisible();

  await page.reload();
  await expect(page.getByText('1234').first()).toBeVisible();
  await page.goto('./#/puzzles');
  await expect(page.getByText('1 puzzle er klar i dag')).toBeVisible();
});

test('reads the rating chart with the keyboard, and in a table', async ({ page }) => {
  const attempts = [900, 950, 1000].map((ratingAfter, i) => ({
    id: `a${i}`, time: new Date(2026, 0, 10 + i, 12).getTime(), puzzleId: `p${i}`, puzzleRating: 950, themes: ['fork'], result: 'solved', source: 'training', ratingAfter,
  }));
  await seed(page, player(1000), { attempts });
  await page.goto('./#/fremgang');
  const chart = page.getByRole('slider', { name: 'Rating i puzzles over tid' });
  await chart.focus();
  await chart.press('ArrowLeft');
  await expect(chart).toHaveAttribute('aria-valuetext', /^950, 11\. jan/);
  await page.getByText('Vis tallene').click();
  await expect(page.getByRole('row', { name: /10\. jan.* 900/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
