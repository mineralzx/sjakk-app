import { expect, test } from '@playwright/test';
import { playAnyMove, player, seed, square, tapMove, watchErrors, yourTurn } from './helpers.ts';

test('plays against a bot, takes back a move, gets a hint and gives up', async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page, player(1000));
  await page.getByRole('link', { name: 'Spill', exact: true }).click();
  await expect(page.getByText('Passer for deg')).toBeVisible();
  await page.getByRole('button', { name: /^Ella/ }).click();
  await page.getByRole('button', { name: 'Hvit' }).click();
  await page.getByRole('button', { name: 'Spill mot Ella' }).click();

  await yourTurn(page);
  await tapMove(page, 'e2', 'e4');
  await expect(page.getByText('Ella tenker …')).toBeVisible();
  await expect(page.getByText(/Ella spilte/)).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Angre' }).click();
  await expect(square(page, 'e2').locator('[data-piece="wP"]')).toBeVisible();
  await expect(page.getByText(/teller ikke på ratingen/)).toBeVisible();

  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText('Prøv trekket som er markert')).toBeVisible({ timeout: 15_000 });

  // The game is still there after a reload.
  await tapMove(page, 'd2', 'd4');
  await yourTurn(page);
  await page.reload();
  await expect(square(page, 'd4').locator('[data-piece="wP"]')).toBeVisible();

  await page.getByRole('button', { name: 'Gi opp' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Gi opp' }).click();
  await expect(page.getByText('Du tapte')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gransk partiet' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('says so when the engine cannot be loaded, and can try again', async ({ page, context }) => {
  await context.route('**/stockfish.wasm', (route) => route.abort());
  await seed(page, { ...player(1000), currentGame: { botId: 'nora', color: 'w', moves: ['a2a3', 'a7a6', 'h2h3'], helped: false } });
  await page.goto('./#/spill/parti');
  await expect(page.getByText('Sjakkmotoren startet ikke')).toBeVisible();
  await context.unroute('**/stockfish.wasm');
  await page.getByRole('button', { name: 'Prøv igjen' }).click();
  await yourTurn(page);
});

test('stays responsive through many moves', async ({ page }) => {
  await seed(page, { ...player(1000), currentGame: { botId: 'henrik', color: 'w', moves: [], helped: false } });
  await page.goto('./#/spill/parti');
  // Counts how long the page is ever blocked. The engine must run beside it, not in it.
  await page.evaluate(() => {
    const state = window as unknown as { longest: number };
    state.longest = 0;
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      state.longest = Math.max(state.longest, now - last);
      last = now;
    }, 20);
  });
  for (let i = 0; i < 8; i++) {
    await yourTurn(page);
    await playAnyMove(page, 'w');
    await expect(page.getByText(/tenker …|Matt|Du tapte/)).toBeVisible();
    if (await page.getByText(/Du tapte/).isVisible()) break;
  }
  expect(await page.evaluate(() => (window as unknown as { longest: number }).longest)).toBeLessThan(700);
});

test('finishes a game with mate and reviews it', async ({ page }) => {
  // White has missed mate in one on f7, and can now mate anyway.
  const moves = ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5e2', 'f6g8', 'e2h5', 'a7a6'];
  await seed(page, { ...player(1000), currentGame: { botId: 'jonas', color: 'w', moves, helped: false } });
  await page.goto('./#/spill/parti');
  await yourTurn(page);
  await tapMove(page, 'h5', 'f7');
  await expect(page.getByText('Du vant!')).toBeVisible();
  await expect(page.getByText(/Ratingen din mot bots er nå/)).toBeVisible();
  await page.getByRole('link', { name: 'Gransk partiet' }).click();
  await expect(page.getByText('Din presisjon')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('row', { name: /Stor feil/ })).toBeVisible();

  // The missed mate, with the better move on the board.
  await page.getByRole('button', { name: 'Høydepunktene' }).click();
  await expect(page.getByText('4. De2: Stor feil')).toBeVisible();
  await expect(page.getByText(/Dxf7# var matt\. Vinnersjansen din falt fra omtrent 100 %/)).toBeVisible();
  await expect(square(page, 'e2').locator('[data-piece="wQ"]')).toBeVisible();
  await page.getByRole('button', { name: 'Vis bedre trekk' }).click();
  await expect(square(page, 'h5').locator('[data-piece="wQ"]')).toBeVisible();

  // Step by step, and back to the overview. The chart opens a move too.
  await page.getByRole('button', { name: 'Neste trekk' }).click();
  await expect(page.getByText(/4… Sg8: /)).toBeVisible();
  await page.getByRole('button', { name: 'Tilbake' }).click();
  await page.getByRole('slider', { name: 'Vinnersjansen din gjennom partiet' }).press('End');
  await page.keyboard.press('Enter');
  await expect(page.getByText('6. Dxf7#: Best')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: '4. De2' }).click();
  await page.getByRole('link', { name: 'Øv på matt i 1' }).click();
  await expect(page).toHaveURL(/#\/puzzles\/tema\/mateIn1$/);
});
