import { describe, expect, it } from 'vitest';
import { centipawns, parseBestMove, parseEloRange, parseInfo, winChance } from './uci.ts';

describe('engine answers', () => {
  it('reads lines with a score', () => {
    expect(parseInfo('info depth 12 seldepth 17 multipv 2 score cp -31 nodes 9 nps 9 time 1 pv e7e5 g1f3')).toEqual({
      rank: 2, depth: 12, score: { type: 'cp', value: -31 }, moves: ['e7e5', 'g1f3'],
    });
    expect(parseInfo('info depth 5 score mate -2 pv g8h8')?.score).toEqual({ type: 'mate', value: -2 });
  });

  it('skips lines without a final score', () => {
    expect(parseInfo('info depth 8 currmove e2e4 currmovenumber 1')).toBeNull();
    expect(parseInfo('info depth 8 score cp 20 lowerbound nodes 1 pv e2e4')).toBeNull();
  });

  it('reads the best move', () => {
    expect(parseBestMove('bestmove e7e8q ponder a2a1')).toBe('e7e8q');
    expect(parseBestMove('bestmove (none)')).toBeNull();
    expect(parseBestMove('info depth 1')).toBeUndefined();
  });

  it('reads the rating range', () => {
    expect(parseEloRange('option name UCI_Elo type spin default 1320 min 1320 max 3190')).toEqual({ min: 1320, max: 3190 });
    expect(parseEloRange('option name Hash type spin default 16 min 1 max 2048')).toBeNull();
  });
});

describe('scores', () => {
  it('turn into winning chances', () => {
    expect(winChance({ type: 'cp', value: 0 })).toBe(50);
    expect(winChance({ type: 'cp', value: 300 })).toBeGreaterThan(70);
    expect(winChance({ type: 'mate', value: -3 })).toBe(0);
  });

  it('put quick mates first', () => {
    const [slow, quick, queenUp] = [{ type: 'mate', value: 5 }, { type: 'mate', value: 1 }, { type: 'cp', value: 1900 }] as const;
    expect(centipawns(quick)).toBeGreaterThan(centipawns(slow));
    expect(centipawns(slow)).toBeGreaterThan(centipawns(queenUp));
  });
});
