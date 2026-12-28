import { describe, expect, it } from 'vitest';
import { readPgn } from './pgn.ts';

const CHESS_COM = `[Event "Live Chess"]
[Site "Chess.com"]
[White "ola_n"]
[Black "kari-2"]
[Result "1-0"]
[CurrentPosition "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"]
[TimeControl "600"]
[Termination "ola_n won by checkmate"]
[Link "https://www.chess.com/game/live/1"]

1. e4 {[%clk 0:09:58.1]} 1... e5 {[%clk 0:09:57]} 2. Bc4 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:50]} 3. Qh5 {[%clk 0:09:50]} 3... Nf6 {[%clk 0:09:50]} 4. Qxf7# {[%clk 0:09:50]} 1-0`;

const LICHESS = `[Event "rated blitz game"]
[Site "https://lichess.org/abcdefgh"]
[White "x"]
[Black "y"]
[Result "0-1"]
[Variant "Standard"]
[Opening "Italian Game"]

1. e4 { [%eval 0.18] [%clk 0:03:00] } 1... e5 { [%eval 0.21] } 2. Nf3 Nc6 3. Bc4?! { (0.3 → -0.2) Inaccuracy. d4 was best. } (3. d4 exd4 4. Nxd4) 3... Bc5 $1 4. O-O Nf6 { White resigns. } 0-1`;

describe('readPgn', () => {
  it('reads a game from Chess.com', () => {
    expect(readPgn(CHESS_COM)).toEqual({
      white: 'ola_n', black: 'kari-2', result: '1-0', fen: undefined, moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'],
    });
  });

  it('reads a game from Lichess, without the side lines', () => {
    expect(readPgn(LICHESS)).toMatchObject({ white: 'x', result: '0-1', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1', 'g8f6'] });
  });

  it('takes the first of several games, and lines from Windows', () => {
    expect(readPgn(`${LICHESS}\n\n\n${CHESS_COM}`).white).toBe('x');
    expect(readPgn(CHESS_COM.replace(/\n/g, '\r\n')).moves).toHaveLength(7);
  });

  it('manages with only the moves', () => {
    expect(readPgn('1.e4 e5 2.Nf3 Nc6 3.Bb5')).toMatchObject({ white: 'Hvit', black: 'Svart', result: null, moves: { length: 5 } });
  });

  it('starts from another position when the game did', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
    expect(readPgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. e4 Ke7 *`)).toMatchObject({ fen, moves: ['e2e4', 'e8e7'] });
  });

  it.each([
    ['a link', 'https://lichess.org/abcdefgh', /lenke/],
    ['other text', 'hei på deg', /Klarte ikke/],
    ['an illegal move', '1. e4 e5 2. Ke3', /Klarte ikke/],
    ['a game without moves', '[White "x"]\n[Black "y"]\n\n*', /ingen trekk/],
    ['a variant', '[Variant "Chess960"]\n\n1. e4 *', /varianter/],
  ])('explains what is wrong with %s', (_, text, message) => {
    expect(() => readPgn(text)).toThrow(message);
  });
});
