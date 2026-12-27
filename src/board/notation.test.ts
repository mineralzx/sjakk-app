import { expect, it } from 'vitest';
import { norwegianSan } from './notation.ts';

it.each([
  ['Qxf7#', 'Dxf7#'],
  ['Nbd2', 'Sbd2'],
  ['bxc8=R+', 'bxc8=T+'],
  ['Bb5', 'Lb5'],
  ['O-O-O+', '0-0-0+'],
])('%s -> %s', (san, expected) => {
  expect(norwegianSan(san)).toBe(expected);
});
