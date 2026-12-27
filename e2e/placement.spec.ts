import { expect, test } from '@playwright/test';
import { watchErrors } from './helpers.ts';

test('takes the level test and gives an estimate', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.getByRole('link', { name: 'Finn nivået mitt' }).click();
  await page.getByRole('button', { name: /Spiller av og til/ }).click();
  for (let i = 1; i <= 12; i++) {
    await expect(page.getByText(`${i} av 12`)).toBeVisible();
    await page.getByRole('button', { name: 'Vet ikke' }).click();
  }
  await expect(page.getByText(/omtrent \d+/)).toBeVisible();
  await expect(page.getByText(/ikke det samme som rating fra FIDE/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Øv mer på' })).toBeVisible();
  // Nothing solved from a start at 1050 must land far lower.
  const rating = Number((await page.getByText(/omtrent \d+/).textContent())!.match(/\d+/)![0]);
  expect(rating).toBeLessThan(750);
  await page.getByRole('link', { name: 'Kom i gang' }).click();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Finn nivået mitt' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('skips the test for those who do not know the rules', async ({ page }) => {
  await page.goto('./#/nivatest');
  await page.getByRole('button', { name: /Kan ikke reglene/ }).click();
  await expect(page).toHaveURL(/#\/laer$/);
});
