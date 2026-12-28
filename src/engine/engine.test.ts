import { expect, it } from 'vitest';
import { Engine } from './engine.ts';

/** An engine that answers every search with these lines. */
function scripted(answer: string[]): Promise<Engine> {
  let onLine = (_: string) => {};
  const reply = (...lines: string[]) => queueMicrotask(() => lines.forEach((line) => onLine(line)));
  return Engine.start({
    send(command) {
      if (command === 'uci') reply('option name UCI_Elo type spin default 1320 min 1320 max 3190', 'uciok');
      if (command === 'isready') reply('readyok');
      if (command.startsWith('go')) reply(...answer);
    },
    listen: (listener) => (onLine = listener),
    close() {},
  });
}
const info = (depth: number, rank: number, move: string, bound = '') => `info depth ${depth} seldepth 9 multipv ${rank} score cp ${50 - rank}${bound} nodes 9 pv ${move}`;
const movesOf = async (answer: string[], lines: number) =>
  (await (await scripted(answer)).search('any', { lines })).lines.map(({ depth, moves }) => `${depth}:${moves[0]}`);

it('gives the last complete set of moves when the time ran out in the middle of the next', async () => {
  const first = [info(9, 1, 'g7g6'), info(9, 2, 'd8e7'), info(9, 3, 'd8f6'), info(9, 4, 'g8h6')];
  // The knight move has passed the queen move, whose own score is not ready.
  const second = [info(10, 1, 'g7g6'), info(10, 2, 'd8e7'), info(10, 3, 'g8h6'), info(10, 4, 'd8f6', ' upperbound')];
  expect(await movesOf([...first, ...second, 'bestmove g7g6'], 4)).toEqual(['9:g7g6', '9:d8e7', '9:d8f6', '9:g8h6']);
});

it('gives the deepest moves, also when there are fewer legal moves than asked for', async () => {
  const answer = [info(1, 1, 'a1a2'), info(1, 2, 'a1b1'), info(2, 1, 'a1b1'), info(2, 2, 'a1a2'), 'bestmove a1b1'];
  expect(await movesOf(answer, 8)).toEqual(['2:a1b1', '2:a1a2']);
  expect(await movesOf([info(1, 1, 'a1a2'), info(2, 1, 'a1b1'), 'bestmove a1b1'], 1)).toEqual(['2:a1b1']);
  expect(await movesOf(['bestmove (none)'], 4)).toEqual([]);
});
