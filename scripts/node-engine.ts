import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Engine } from '../src/engine/engine.ts';

const FILE = path.resolve(import.meta.dirname, '../node_modules/stockfish/bin/stockfish-19-lite-single.js');

/** The same engine as in the app, for tests and scripts. Remember to close it. */
export function startNodeEngine(): Promise<Engine> {
  const child = spawn(process.execPath, [FILE], { stdio: ['pipe', 'pipe', 'ignore'] });
  return Engine.start({
    send: (command) => child.stdin.write(`${command}\n`),
    listen(onLine, onError) {
      createInterface({ input: child.stdout }).on('line', onLine);
      child.on('error', onError);
      child.on('exit', () => onError(new Error('The engine stopped')));
    },
    close: () => child.kill(),
  });
}
