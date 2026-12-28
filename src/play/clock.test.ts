import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { formatTime, newClock, spend, thinkingTime, timeoutEnd } from './clock.ts';

describe('clock', () => {
  it('starts with the same time for both, or not at all', () => {
    expect(newClock('none')).toBeNull();
    expect(newClock('3+2')).toEqual({ increment: 2000, left: { w: 180_000, b: 180_000 } });
  });

  it('takes the time from the side to move, and adds the increment only after a move', () => {
    const clock = newClock('3+2')!;
    expect(spend(clock, 'w', 5000, true).left).toEqual({ w: 177_000, b: 180_000 });
    expect(spend(clock, 'b', 5000, false).left).toEqual({ w: 180_000, b: 175_000 });
    expect(spend(clock, 'w', 999_999, false).left.w).toBe(0);
  });

  it('shows minutes and seconds, and tenths at the end', () => {
    expect([600_000, 249_000, 60_000, 59_001, 20_000, 19_940, 9_400, 0].map(formatTime)).toEqual(['10:00', '4:09', '1:00', '1:00', '0:20', '20,0', '9,4', '0,0']);
  });

  it('gives the win to the other side, unless they can never give mate', () => {
    expect(timeoutEnd(new Chess(), 'w')).toMatchObject({ winner: 'b' });
    expect(timeoutEnd(new Chess('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'b')).toMatchObject({ winner: 'w' });
    expect(timeoutEnd(new Chess('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'w')).toMatchObject({ winner: null });
    expect(timeoutEnd(new Chess('4k1n1/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'w')).toMatchObject({ winner: null });
    expect(timeoutEnd(new Chess('4k1nb/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'w')).toMatchObject({ winner: 'b' });
  });

  it('makes the bot answer fast when it has little time, and never use much of what it has', () => {
    expect(thinkingTime(undefined)).toBe(700);
    expect(thinkingTime(10_000, () => 1)).toBeLessThan(500);
    for (const left of [21_000, 180_000, 900_000]) expect(thinkingTime(left, () => 1)).toBeLessThan(left * 0.06);
  });
});
