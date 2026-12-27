import type { ReactNode } from 'react';
import type { PieceRenderObject } from 'react-chessboard';

/** The app's own piece set, drawn on a 100 × 100 grid. Colours come from styles.css. */
const SHAPES: Record<string, ReactNode> = {
  P: (
    <>
      <path d="M41 46h18q0 14 10 25H31q10-11 10-25z" />
      <circle cx="50" cy="33" r="14" />
      <rect x="26" y="71" width="48" height="13" rx="4" />
    </>
  ),
  R: (
    <>
      <path d="M27 20h12v8h6v-8h10v8h6v-8h12v18l-7 7v26H34V45l-7-7z" />
      <path className="piece-detail" d="M35 45h30" />
      <rect x="22" y="71" width="56" height="13" rx="4" />
    </>
  ),
  N: (
    <>
      <path d="M32 71c-1-13 11-17 14-25-5 4-11 4-15 8-4 3-11-1-11-7 0-5 6-9 9-16 3-8 9-12 16-14l3-9 9 9c15 4 22 20 20 54z" />
      <path className="piece-detail" d="M58 27c8 7 11 18 10 32" />
      <circle className="piece-dot" cx="41" cy="32" r="3.5" />
      <rect x="22" y="71" width="56" height="13" rx="4" />
    </>
  ),
  B: (
    <>
      <path d="M43 57h14q1 8 9 14H34q8-6 9-14z" />
      <path d="M50 17c14 10 20 22 14 34a4 4 0 0 1-4 2H40a4 4 0 0 1-4-2c-6-12 0-24 14-34z" />
      <circle cx="50" cy="14" r="5" />
      <path className="piece-detail" d="m52 40 8-10" />
      <rect x="34" y="51" width="32" height="8" rx="4" />
      <rect x="24" y="71" width="52" height="13" rx="4" />
    </>
  ),
  Q: (
    <>
      <path d="m19 31 14 17 3-24 14 20 14-20 3 24 14-17-9 40H28z" />
      <circle cx="18" cy="29" r="5" />
      <circle cx="36" cy="20" r="5" />
      <circle cx="64" cy="20" r="5" />
      <circle cx="82" cy="29" r="5" />
      <path className="piece-detail" d="M31 62h38" />
      <rect x="22" y="71" width="56" height="13" rx="4" />
    </>
  ),
  K: (
    <>
      <path d="M46 8h8v7h7v8h-7v10h-8V23h-7v-8h7z" />
      <path d="M50 32c12-8 32-5 29 12-1 9-8 14-10 27H31c-2-13-9-18-10-27-3-17 17-20 29-12z" />
      <path className="piece-detail" d="M50 35v23M33 61h34" />
      <rect x="22" y="71" width="56" height="13" rx="4" />
    </>
  ),
};

const NAMES: Record<string, string> = { P: 'bonde', R: 'tårn', N: 'springer', B: 'løper', Q: 'dronning', K: 'konge' };

export function PieceImage({ color, type }: { color: 'w' | 'b'; type: string }) {
  return (
    <svg
      className={`piece piece-${color}`} viewBox="0 0 100 100" role="img"
      aria-label={`${color === 'w' ? 'Hvit' : 'Svart'} ${NAMES[type]}`}
    >
      {SHAPES[type]}
    </svg>
  );
}

export const pieces: PieceRenderObject = Object.fromEntries(
  (['w', 'b'] as const).flatMap((color) =>
    Object.keys(SHAPES).map((type) => [`${color}${type}`, () => <PieceImage color={color} type={type} />]),
  ),
);
