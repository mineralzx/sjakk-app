import { Chess } from 'chess.js';
import type { ImportedGame } from '../storage/index.ts';

export type PastedGame = Pick<ImportedGame, 'white' | 'black' | 'result' | 'fen' | 'moves'>;

/** Reads a game copied from Chess.com, Lichess or another chess program. Throws a message in Norwegian if it cannot be used. */
export function readPgn(text: string): PastedGame {
  const pasted = text.trim();
  if (/^https?:\/\/\S+$/.test(pasted)) {
    throw new Error('Dette er en lenke. Åpne partiet, velg å dele det, og kopier PGN-teksten i stedet.');
  }
  // A file with several games: take the first.
  const first = pasted.replace(/\r/g, '').split(/\n\s*\n(?=\[Event )/)[0]!;
  const variant = /\[Variant "([^"]*)"\]/.exec(first)?.[1];
  if (variant && !['Standard', 'From Position', 'Chess'].includes(variant)) {
    throw new Error('Partigranskeren kan bare vanlig sjakk, ikke varianter.');
  }

  const game = new Chess();
  try {
    game.loadPgn(first);
  } catch {
    throw new Error('Klarte ikke å lese partiet. Sjekk at du har kopiert hele PGN-teksten.');
  }
  const moves = game.history({ verbose: true }).map(({ lan }) => lan);
  if (!moves.length) throw new Error('Fant ingen trekk i teksten.');
  const headers = game.getHeaders();
  const name = (value: string | null | undefined, fallback: string) => (value && value !== '?' ? value : fallback);
  const result = (['1-0', '0-1', '1/2-1/2'] as const).find((known) => known === headers.Result) ?? null;
  return { white: name(headers.White, 'Hvit'), black: name(headers.Black, 'Svart'), result, fen: headers.FEN ?? undefined, moves };
}
