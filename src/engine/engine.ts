import { parseBestMove, parseEloRange, parseInfo, type EngineLine } from './uci.ts';

/** How to talk to the engine: a Web Worker in the app, a process in tests. */
export interface Transport {
  send(command: string): void;
  /** Called for every line from the engine. */
  listen(onLine: (line: string) => void, onError: (error: Error) => void): void;
  close(): void;
}

/** The moves of a game from the normal starting position, or from `fen`. In UCI. */
export interface PlayedMoves {
  fen?: string;
  moves: string[];
}

export interface SearchOptions {
  depth?: number;
  /** In milliseconds. */
  movetime?: number;
  /** How many of the best moves to return. */
  lines?: number;
  /** Plays weaker, like a player with this rating. Must be inside `eloRange`. */
  elo?: number;
}

export interface SearchResult {
  best: string | null;
  /** Best first. */
  lines: EngineLine[];
}

export class Engine {
  readonly eloRange: { min: number; max: number };
  private readonly channel: Channel;
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(channel: Channel, eloRange: { min: number; max: number }) {
    this.channel = channel;
    this.eloRange = eloRange;
  }

  static async start(transport: Transport): Promise<Engine> {
    const channel = new Channel(transport);
    let range = null as ReturnType<typeof parseEloRange>;
    await channel.ask('uci', (line) => {
      range ??= parseEloRange(line);
      return line === 'uciok';
    });
    if (!range) throw new Error('The engine did not report UCI_Elo');
    return new Engine(channel, range);
  }

  /** `position` is a FEN, or the moves of a game. One search runs at a time. */
  search(position: string | PlayedMoves, { depth, movetime, lines = 1, elo }: SearchOptions): Promise<SearchResult> {
    const run = async (): Promise<SearchResult> => {
      const { channel } = this;
      channel.send(`setoption name MultiPV value ${lines}`);
      channel.send(`setoption name UCI_LimitStrength value ${elo !== undefined}`);
      if (elo !== undefined) channel.send(`setoption name UCI_Elo value ${elo}`);
      const { fen, moves } = typeof position === 'string' ? { fen: position, moves: [] } : position;
      channel.send(`position ${fen ? `fen ${fen}` : 'startpos'}${moves.length ? ` moves ${moves.join(' ')}` : ''}`);
      await channel.ask('isready', (line) => line === 'readyok');

      // The moves come in sets, the best first. When the time runs out, the last set can lack some of them,
      // and then the one before it counts. Mixed together, a move could be there twice and another be gone.
      let set: EngineLine[] = [];
      let complete: EngineLine[] = [];
      let best: string | null = null;
      const limits = [depth && `depth ${depth}`, movetime && `movetime ${movetime}`].filter(Boolean).join(' ');
      await channel.ask(`go ${limits || 'depth 12'}`, (line) => {
        const info = parseInfo(line);
        if (info?.rank === 1) set = [];
        if (info?.rank === set.length + 1) set.push(info);
        if (set.length >= complete.length) complete = set;
        const move = parseBestMove(line);
        if (move !== undefined) best = move;
        return move !== undefined;
      });
      return { best, lines: complete };
    };
    const result = this.queue.then(run);
    this.queue = result.catch(() => {});
    return result;
  }

  close() {
    this.channel.close();
  }
}

/** Sends a command and waits for the line that ends the answer. */
class Channel {
  private onLine: (line: string) => void = () => {};
  private onError: (error: Error) => void = () => {};
  private failure: Error | null = null;
  private readonly transport: Transport;

  constructor(transport: Transport) {
    this.transport = transport;
    transport.listen(
      (line) => this.onLine(line),
      (error) => {
        this.failure = error;
        this.onError(error);
      },
    );
  }

  send(command: string) {
    this.transport.send(command);
  }

  ask(command: string, isLast: (line: string) => boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.failure) {
        reject(this.failure);
        return;
      }
      this.onError = reject;
      this.onLine = (line) => {
        if (isLast(line)) resolve();
      };
      this.send(command);
    });
  }

  close() {
    this.transport.close();
  }
}
