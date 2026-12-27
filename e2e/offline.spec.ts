import { expect, test } from '@playwright/test';
import { player, seed, tapMove } from './helpers.ts';

test('works without a connection after the first visit', async ({ page, context }) => {
  await seed(page, player(1000));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();

  await page.goto('./#/puzzles/anbefalt');
  await expect(page.getByText('Finn det beste trekket.')).toBeVisible();

  await page.goto('./#/spill');
  await page.getByRole('button', { name: /^Nora/ }).click();
  await page.getByRole('button', { name: 'Hvit' }).click();
  await page.getByRole('button', { name: 'Spill mot Nora' }).click();
  await tapMove(page, 'e2', 'e4');
  await expect(page.getByText(/Nora spilte/)).toBeVisible({ timeout: 15_000 });
});

test('can be installed', async ({ page }) => {
  await page.goto('./');
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
    const json = await (await fetch(link.href)).json();
    const icons = await Promise.all(json.icons.map(async ({ src }: { src: string }) => (await fetch(new URL(src, link.href))).ok));
    return { name: json.name, display: json.display, start: new URL(json.start_url, link.href).pathname, icons };
  });
  expect(manifest).toEqual({ name: 'Sjakktrener', display: 'standalone', start: '/sjakk-app/', icons: [true, true, true] });
});
