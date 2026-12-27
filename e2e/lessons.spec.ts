import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { Chess } from 'chess.js';
import type { Course, FindTask, Lesson, LessonTask } from '../src/lessons/types.ts';
import { player, seed, square, tapMove, watchErrors } from './helpers.ts';

// Plays what the course files say, so the tests survive new texts and lessons.
const FOLDER = 'src/content/lessons';
const LESSONS = readdirSync(FOLDER).flatMap((file) => (JSON.parse(readFileSync(`${FOLDER}/${file}`, 'utf8')) as Course).lessons);
const isFind = (task: LessonTask): task is FindTask => task.kind === 'find';

const PROMOTIONS: Record<string, string> = { q: 'Dronning', r: 'Tårn', b: 'Løper', n: 'Springer' };

async function playMove(page: Page, uci: string) {
  await tapMove(page, uci.slice(0, 2), uci.slice(2, 4));
  if (uci[4]) await page.getByRole('button', { name: PROMOTIONS[uci[4]] }).click();
}

const status = (page: Page) => page.locator('.status');
const next = (page: Page) => page.getByRole('button', { name: /Neste oppgave|Se oppsummeringen/ });

/** Opens the lesson and steps through the explanation and the example. */
async function openTasks(page: Page, { id, intro, example }: Lesson) {
  await seed(page, player(1000));
  await page.goto(`./#/laer/kurs/${id}`);
  for (let i = 1; i < intro.length + 1 + example.moves.length; i++) await page.getByRole('button', { name: 'Neste', exact: true }).click();
  await page.getByRole('button', { name: 'Start oppgavene' }).click();
}

test('takes a lesson from start to end and remembers it', async ({ page }) => {
  const errors = watchErrors(page);
  const lesson = LESSONS.find(({ tasks }) => tasks.every(isFind) && tasks.some((task) => isFind(task) && task.moves.length > 1))!;
  const tasks = lesson.tasks.filter(isFind);
  await openTasks(page, lesson);

  for (const [i, { fen, moves, also = [] }] of tasks.entries()) {
    await expect(page.getByText(`Oppgave ${i + 1} av ${tasks.length}`)).toBeVisible();
    if (i === 0) {
      const wrong = new Chess(fen).moves({ verbose: true })
        .find(({ lan, san, promotion }) => !promotion && !san.includes('#') && ![moves[0], ...also].includes(lan))!;
      await playMove(page, wrong.lan);
      await expect(status(page)).toContainText('Prøv igjen.');
    }
    for (const [ply, move] of moves.entries()) {
      if (ply % 2 === 0) await playMove(page, move);
      else await expect(status(page)).toContainText('Hva nå?');
    }
    await expect(status(page)).toContainText(i === 0 ? 'Løst etter flere forsøk' : 'Riktig!');
    await next(page).click();
  }

  const result = `${tasks.length - 1} av ${tasks.length}`;
  await expect(page.getByText(result)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Husk dette' })).toBeVisible();
  await page.getByRole('button', { name: 'Ferdig' }).click();
  await expect(page).toHaveURL(/#\/laer$/);
  await page.reload();
  await expect(page.getByText(`Ferdig. ${result} på første forsøk`)).toBeVisible();
  expect(errors).toEqual([]);
});

test('plays a position out against the engine, with help', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  // The shortest one that comes after tasks that can be shown.
  const candidates = LESSONS.flatMap((lesson) => {
    const index = lesson.tasks.findIndex(({ kind }) => kind === 'play');
    const task = lesson.tasks[index];
    return task?.kind === 'play' && task.goal !== 'draw' ? [{ lesson, index, task }] : [];
  });
  const { lesson, index, task } = candidates.sort((a, b) => a.task.maxMoves - b.task.maxMoves)[0]!;
  const color = task.fen.split(' ')[1]!;
  await openTasks(page, lesson);
  for (let i = 0; i < index; i++) {
    await page.getByRole('button', { name: 'Vis løsning' }).click();
    await next(page).click();
  }

  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText(task.hint)).toBeVisible();
  for (let i = 0; i < task.maxMoves && !(await next(page).isVisible()); i++) {
    await page.getByRole('button', { name: 'Vis et trekk' }).click();
    await expect(page.getByText('Trekket er markert')).toBeVisible();
    const marked = await page.locator('[data-square]').evaluateAll((squares) =>
      squares.filter((s) => s.outerHTML.includes('--board-hint')).map((s) => s.getAttribute('data-square')!));
    expect(marked).toHaveLength(2);
    const isFrom = await square(page, marked[0]!).locator(`[data-piece^="${color}"]`).count();
    const [from, to] = isFrom ? marked : marked.reverse();
    await tapMove(page, from!, to!);
    const queen = page.getByRole('button', { name: 'Dronning' });
    const answered = page.getByText('Din tur').or(next(page));
    await expect(queen.or(answered)).toBeVisible({ timeout: 15_000 });
    if (await queen.isVisible()) await queen.click();
    await expect(answered).toBeVisible({ timeout: 15_000 });
  }
  await expect(status(page)).toContainText(/Matt!|Bonden kom i mål/);
  await expect(next(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('without a saved engine', () => {
  test.use({ serviceWorkers: 'block' }); // It would answer from its cache.

  test('says so when the engine cannot be loaded, and can retry', async ({ page }) => {
    const lesson = LESSONS.find(({ tasks }) => tasks.some(({ kind }) => kind === 'play'))!;
    const index = lesson.tasks.findIndex(({ kind }) => kind === 'play');
    await page.route('**/stockfish/stockfish.js', (route) => route.abort());
    await openTasks(page, lesson);
    for (let i = 0; i < index; i++) {
      await page.getByRole('button', { name: 'Vis løsning' }).click();
      await next(page).click();
    }
    // Any move that does not end the game.
    const move = new Chess(lesson.tasks[index]!.fen).moves({ verbose: true }).find(({ san, promotion }) => !promotion && !san.includes('#'))!;
    await tapMove(page, move.from, move.to);
    await expect(status(page)).toContainText('Sjakkmotoren startet ikke');
    await page.unroute('**/stockfish/stockfish.js');
    await page.getByRole('button', { name: 'Prøv igjen' }).click();
    await expect(status(page)).toContainText(/Din tur|glapp|Remis|Patt/);
  });
});

test('handles an address with an unknown lesson', async ({ page }) => {
  await page.goto('./#/laer/kurs/finnes-ikke');
  await page.getByRole('link', { name: 'Se alle leksjonene' }).click();
  await expect(page.getByRole('heading', { name: 'Kurs' })).toBeVisible();
});
