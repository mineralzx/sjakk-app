import { Engine, type Transport } from './engine.ts';

function workerTransport(): Transport {
  const worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish.js`);
  return {
    send: (command) => worker.postMessage(command),
    listen(onLine, onError) {
      worker.onmessage = ({ data }) => String(data).split('\n').forEach(onLine);
      worker.onerror = (event) => onError(new Error(event.message || 'The engine could not be loaded'));
    },
    close: () => worker.terminate(),
  };
}

let engine: Promise<Engine> | null = null;

/** Starts the engine the first time it is needed. If it fails, the next call tries again. */
export function getEngine(): Promise<Engine> {
  if (!engine) {
    const starting = Engine.start(workerTransport());
    engine = starting;
    starting.catch(() => {
      if (engine === starting) engine = null;
    });
  }
  return engine;
}
