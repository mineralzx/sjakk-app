const LETTERS: Record<string, string> = { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' };

/** Turns SAN into Norwegian notation: Qxf7# -> Dxf7#, O-O -> 0-0. Files are lower case, so only pieces change. */
export function norwegianSan(san: string): string {
  return san.replace(/[KQRBN]/g, (letter) => LETTERS[letter]!).replace(/O/g, '0');
}
