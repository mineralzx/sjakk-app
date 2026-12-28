import { Chess } from 'chess.js';
import { expect, test } from '@playwright/test';
import { startNodeEngine } from '../scripts/node-engine.ts';
import { player, seed, tapMove, watchErrors } from './helpers.ts';

test('wins an endgame against the engine, and gets it back later', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await seed(page, player(1000));
  await page.goto('./#/laer');
  await page.getByRole('link', { name: /^Øv på sluttspill/ }).click();
  await page.getByRole('link', { name: /^To tårn mot konge/ }).click();

  // The position is random, so an engine here plays for the player.
  const engine = await startNodeEngine();
  const board = page.getByRole('group', { name: 'Sjakkbrett' });
  try {
    for (;;) {
      await expect(board).toHaveAttribute('data-fen', / w /, { timeout: 15_000 });
      const game = new Chess((await board.getAttribute('data-fen'))!);
      const { best } = await engine.search(game.fen(), { depth: 14 });
      await tapMove(page, best!.slice(0, 2), best!.slice(2, 4));
      game.move(best!);
      if (game.isCheckmate()) break;
    }
  } finally {
    engine.close();
  }
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText('Klart på første forsøk')).toBeVisible();
  await expect(page.getByText('Det kommer tilbake i morgen.')).toBeVisible();
  await page.getByRole('link', { name: 'Alle sluttspill' }).click();
  await expect(page.getByRole('link', { name: /^To tårn mot konge.*tilbake i morgen/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('has an endgame that is due in the session', async ({ page }) => {
  await page.route('**/puzzles/index.json', (route) => route.abort());
  await seed(page, player(1000), { reviews: [{ id: 'endgame:lucena', kind: 'endgame', endgame: 'lucena', step: 0, due: 0 }] });
  await expect(page.getByText('Sluttspill: Lucena: bygg broen')).toBeVisible();
  await page.getByRole('link', { name: 'Start økten' }).click();
  await page.getByRole('button', { name: 'Videre til sluttspillet' }).click();
  await expect(page.getByText(/Bonden står på 7\. rad/)).toBeVisible();
});
