import { expect, test, type Page } from '@playwright/test';
import italian from '../src/content/openings/italiensk.json' with { type: 'json' };
import { player, seed, square, tapMove, watchErrors } from './helpers.ts';

const line = italian.lines[0]!;
const moves = line.moves.map(({ move }) => move);
const DAY = 24 * 60 * 60 * 1000;

const review = (due: number) => ({ id: `line:${italian.id}/${line.id}`, kind: 'line', opening: italian.id, line: line.id, step: 0, due });

/** Plays the player's moves (white) from move number `from`, and waits for each answer. */
async function playLine(page: Page, prompt: string | RegExp, from = 0) {
  for (let ply = from; ply < moves.length; ply += 2) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(ply / 2));
    await expect(page.getByText(prompt)).toBeVisible();
    await tapMove(page, moves[ply]!.slice(0, 2), moves[ply]!.slice(2, 4));
    // The reason stays on the screen when the opponent has answered.
    await expect(page.getByText(line.moves[ply]!.why!)).toBeVisible();
  }
}

test('learns a line with arrows, and then plays it from memory', async ({ page }) => {
  test.slow(); // The opponent takes its time, twice through the line.
  const errors = watchErrors(page);
  await seed(page, player(1000));
  await page.goto('./#/laer/apninger');
  await page.getByRole('link', { name: new RegExp(italian.name) }).click();
  await expect(page.getByRole('heading', { name: 'Trekkene i hovedlinjen' })).toBeVisible();
  const video = page.getByRole('link', { name: /The Italian Game.*Chess Vibes/ });
  await expect(video).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/watch\?v=/);
  await expect(video).toHaveAttribute('target', '_blank');
  await page.getByRole('link', { name: line.name }).click();

  await playLine(page, /^Spill /);
  await expect(page.getByText('Det var hele linjen')).toBeVisible();
  await page.getByRole('button', { name: 'Prøv uten pil' }).click();
  await playLine(page, 'Hva spiller du her?');
  await expect(page.getByText('Hele linjen uten feil')).toBeVisible();
  await expect(page.getByText('Den kommer tilbake i morgen.')).toBeVisible();

  await page.getByRole('button', { name: 'Ferdig' }).click();
  await expect(page.getByRole('link', { name: line.name })).toContainText('Øves, tilbake i morgen');
  await page.reload();
  await expect(page.getByRole('link', { name: line.name })).toContainText('Øves, tilbake i morgen');
  expect(errors).toEqual([]);
});

test('repeats a line that is due', async ({ page }) => {
  await seed(page, player(1000), { reviews: [review(Date.now() - DAY)] });
  await page.goto('./#/laer/apninger');
  await expect(page.getByText('1 linje er klar i dag')).toBeVisible();
  await page.getByRole('link', { name: /Repeter åpninger/ }).click();
  await playLine(page, 'Hva spiller du her?');
  await expect(page.getByText('Den kommer tilbake om 3 dager.')).toBeVisible();
  await page.getByRole('button', { name: 'Ferdig' }).click();
  await expect(page.getByText('Ferdig for i dag')).toBeVisible();
  await page.getByRole('link', { name: 'Se alle åpninger' }).click();
  await expect(page.getByText('Ingenting å repetere i dag')).toBeVisible();
});

test('helps after a wrong move and with hints, and brings the line back tomorrow', async ({ page }) => {
  await seed(page, player(1000), { reviews: [review(Date.now() - DAY)] });
  await page.goto(`./#/laer/apninger/${italian.id}/${line.id}`);
  await tapMove(page, 'a2', 'a3');
  await expect(page.getByText('a3 er ikke trekket her')).toBeVisible();
  await expect(square(page, 'a2').locator('[data-piece="wP"]')).toBeVisible();
  await tapMove(page, 'h2', 'h3');
  await expect(page.getByText('Trekket er e4')).toBeVisible();
  await tapMove(page, 'e2', 'e4');
  await expect(page.getByText('Hva spiller du her?')).toBeVisible();
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText('Flytt brikken som er markert')).toBeVisible();
  await page.getByRole('button', { name: 'Mer hint' }).click();
  await tapMove(page, moves[2]!.slice(0, 2), moves[2]!.slice(2, 4));
  await playLine(page, 'Hva spiller du her?', 4);
  await expect(page.getByText('Du kom deg gjennom')).toBeVisible();
  await expect(page.getByText(/Den kommer tilbake i morgen\./)).toBeVisible();
});

test('steps through the main line and a trap', async ({ page }) => {
  const trap = italian.traps[0]!;
  await seed(page, player(1000));
  await page.goto(`./#/laer/apninger/${italian.id}`);
  await page.getByRole('button', { name: 'Neste trekk' }).click();
  await expect(page.getByText(line.moves[0]!.why!)).toBeVisible();
  await page.getByRole('button', { name: 'Vis på brettet' }).first().click();
  const forward = page.getByRole('button', { name: 'Neste trekk' }).last();
  for (let i = 0; i < trap.moves.length; i++) await forward.click();
  await expect(forward).toBeDisabled();
  const { scrollWidth, clientWidth } = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return { scrollWidth, clientWidth };
  });
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test('handles unknown addresses', async ({ page }) => {
  await page.goto(`./#/laer/apninger/${italian.id}/finnes-ikke`);
  await expect(page.getByRole('heading', { name: 'Fant ikke linjen' })).toBeVisible();
  await page.goto('./#/laer/apninger/finnes-ikke');
  await expect(page.getByRole('heading', { name: 'Fant ikke åpningen' })).toBeVisible();
});
