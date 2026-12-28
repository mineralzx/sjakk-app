import { expect, test, type Page } from '@playwright/test';
import italian from '../src/content/openings/italiensk.json' with { type: 'json' };
import { player, seed, tapMove, watchErrors } from './helpers.ts';

/** Counts every tone and noise the app starts. A tap on a button is two of them, and a move is three. */
async function countSounds(page: Page) {
  await page.addInitScript(() => {
    const counter = window as unknown as { sounds: number };
    counter.sounds = 0;
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      const start = prototype.start;
      prototype.start = function (this: AudioScheduledSourceNode, ...when: []) {
        counter.sounds++;
        return start.apply(this, when);
      };
    }
  });
  return () => page.evaluate(() => (window as unknown as { sounds: number }).sounds);
}

const LINE = `./#/laer/apninger/${italian.id}/${italian.lines[0]!.id}`;

test('plays a sound for a move', async ({ page }) => {
  const errors = watchErrors(page);
  const sounds = await countSounds(page);
  await seed(page, player(1000));
  await page.goto(LINE);
  expect(await sounds()).toBe(0);
  await tapMove(page, 'e2', 'e4');
  await expect.poll(sounds).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('is silent when the sound is off, also after a reload', async ({ page }) => {
  const sounds = await countSounds(page);
  await seed(page, player(1000));
  await page.goto('./#/innstillinger');
  const setting = page.getByLabel('Lyd');
  await expect(setting).toHaveValue('high');
  await setting.selectOption({ label: 'Lav' });
  await expect.poll(sounds, 'plays a sample').toBeGreaterThan(0);
  await setting.selectOption({ label: 'Av' });
  await page.waitForTimeout(300); // The setting is saved.
  await page.reload();
  await expect(setting).toHaveValue('off');
  await page.goto(LINE);
  await tapMove(page, 'e2', 'e4');
  await expect(page.getByText(italian.lines[0]!.moves[0]!.why!)).toBeVisible();
  expect(await sounds()).toBe(0);
});
