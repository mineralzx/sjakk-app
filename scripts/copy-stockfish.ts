/** Puts the engine where the app can load it. Runs by itself before `dev` and `build`. */
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = path.join(root, 'node_modules/stockfish');
const to = path.join(root, 'public/stockfish');

mkdirSync(to, { recursive: true });
// The .js file looks for a .wasm file with the same name next to it.
copyFileSync(path.join(from, 'bin/stockfish-19-lite-single.js'), path.join(to, 'stockfish.js'));
copyFileSync(path.join(from, 'bin/stockfish-19-lite-single.wasm'), path.join(to, 'stockfish.wasm'));
copyFileSync(path.join(from, 'Copying.txt'), path.join(to, 'LICENSE.txt'));
