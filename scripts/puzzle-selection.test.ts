import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { isLadderMate } from '../src/engine/motifs.ts';
import { parseCandidate, parseHeader, replay, selectBalanced, type Candidate } from './puzzle-selection.ts';

const HEADER = 'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate';
const ROW =
  '00sJb,Q1b2r1k/p2np2p/5bp1/q7/5P2/4B3/PPP3PP/2KR1B1R w - - 1 17,d1d7 a5e1 d7d1 e1e3 c1b1 e3b6,2235,76,97,640,advantage fork long,https://lichess.org/x,,';

describe('parsing the Lichess dump', () => {
  it('reads the fields we need', () => {
    const candidate = parseCandidate(ROW, parseHeader(HEADER))!;
    expect(candidate).toMatchObject({ id: '00sJb', rating: 2235, themes: ['fork'] });
    expect(candidate.moves).toHaveLength(6);
    expect(() => replay(candidate)).not.toThrow();
  });

  it('follows the header when columns move', () => {
    const swapped = 'FEN,PuzzleId,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes';
    const [id, fen, ...others] = ROW.split(',');
    expect(parseCandidate([fen, id, ...others].join(','), parseHeader(swapped))!.id).toBe('00sJb');
  });

  it('fails loudly when a column is gone', () => {
    expect(() => parseHeader('PuzzleId,FEN,Moves')).toThrow(/Rating/);
  });

  it.each([
    ['unpopular', ROW.replace(',97,', ',40,')],
    ['rarely played', ROW.replace(',640,', ',20,')],
    ['uncertain rating', ROW.replace(',76,', ',200,')],
    ['too hard', ROW.replace(',2235,', ',2900,')],
    ['no theme we teach', ROW.replace('advantage fork long', 'advantage long')],
  ])('rejects a puzzle that is %s', (_, row) => {
    expect(parseCandidate(row, parseHeader(HEADER))).toBeNull();
  });
});

describe('ladder mate', () => {
  it.each([
    ['two rooks', '1R4k1/R7/8/8/8/8/8/6K1 b - - 0 1', true],
    ['queen and rook', '6k1/8/8/8/8/8/1Q6/R5K1 w - - 0 1', false], // not mate yet
    ['along a file', '7R/8/8/k7/8/8/1R6/R5K1 b - - 0 1', true],
    ['back-rank mate behind own pawns', '1R4k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1', false],
    ['queen supported by the king', '6k1/6Q1/6K1/8/8/8/8/8 b - - 0 1', false],
  ])('%s', (_, fen, expected) => {
    expect(isLadderMate(new Chess(fen))).toBe(expected);
  });
});

describe('selectBalanced', () => {
  const make = (id: string, themes: Candidate['themes'], quality: number): Candidate => ({
    id, fen: '', moves: [], rating: 1000, themes, quality,
  });

  it('gives rare themes a place and prefers quality', () => {
    const candidates = [
      ...Array.from({ length: 50 }, (_, i) => make(`fork${i}`, ['fork'], i)),
      make('skewer0', ['skewer'], 1),
      make('skewer1', ['skewer'], 2),
    ];
    const ids = selectBalanced(candidates, 6).map((c) => c.id);
    expect(ids).toHaveLength(6);
    expect(ids).toContain('skewer0');
    expect(ids).toContain('skewer1');
    expect(ids).toContain('fork49');
    expect(ids).not.toContain('fork0');
  });

  it('never picks the same puzzle twice', () => {
    const selected = selectBalanced([make('a', ['fork', 'pin'], 1), make('b', ['pin'], 2)], 10);
    expect(selected.map((c) => c.id).sort()).toEqual(['a', 'b']);
  });
});
