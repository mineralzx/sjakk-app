import { expect, test } from '@playwright/test';
import { player, seed } from './helpers.ts';

/** A Thursday. Last week was 2–8 March. */
const NOW = new Date(2026, 2, 12, 18);

test('shows the report for last week, and sets a new goal', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  const attempts = ['solved', 'solved', 'failed', 'failed', 'failed'].map((result, i) => ({
    id: `a${i}`, time: new Date(2026, 2, 4, 12, i).getTime(), puzzleId: `p${i}`, puzzleRating: 950, themes: ['pin'], result, source: 'training', ratingAfter: 1000 + i,
  }));
  await seed(page, player(1000, { sessionDays: ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-06', '2026-03-10'] }), { attempts });
  await page.getByRole('link', { name: /Ukesrapporten er klar/ }).click();
  await expect(page.getByText('2.–8. mars')).toBeVisible();
  await expect(page.getByText('4 av 4')).toBeVisible();
  await expect(page.getByText('2 av 5', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Øv på binding/i })).toBeVisible();
  await expect(page.getByLabel('mandag: økt fullført')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Sett målet til 5 dager' }).click();
  await expect(page.getByLabel('Dager med økt i uken')).toHaveValue('5');
  await page.getByRole('link', { name: 'Hjem', exact: true }).click();
  await page.reload();
  await expect(page.getByText('1 av 5 dager med økt')).toBeVisible();
});
