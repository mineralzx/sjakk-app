import { Engine, type Transport } from './engine.ts';

const FOLDER = `${import.meta.env.BASE_URL}stockfish/`;

let engine: Promise<Engine> | null = null;

/** Starts the engine the first time it is needed. If it fails or stops, the next call starts a new one. */
export function getEngine(): Promise<Engine> {
  if (!engine) {
    const starting = start(() => {
      if (engine === starting) engine = null;
    });
    engine = starting;
  }
  return engine;
}

async function start(onFailure: () => void): Promise<Engine> {
  try {
    // The worker says nothing if it cannot load this file, so we load it first. Then it is ready in the cache.
    const response = await fetch(`${FOLDER}stockfish.wasm`);
    if (!response.ok) throw new Error(`stockfish.wasm: HTTP ${response.status}`);
    await response.arrayBuffer();
    return await Engine.start(workerTransport(onFailure));
  } catch (error) {
    onFailure();
    throw error;
  }
}

function workerTransport(onFailure: () => void): Transport {
  const worker = new Worker(`${FOLDER}stockfish.js`);
  return {
    send: (command) => worker.postMessage(command),
    listen(onLine, onError) {
      worker.onmessage = ({ data }) => String(data).split('\n').forEach(onLine);
      worker.onerror = (event) => {
        onFailure();
        worker.terminate();
        onError(new Error(event.message || 'The engine stopped'));
      };
    },
    close: () => worker.terminate(),
  };
}
