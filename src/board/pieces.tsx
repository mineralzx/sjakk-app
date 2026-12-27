import type { ReactNode } from 'react';
import type { PieceRenderObject } from 'react-chessboard';

/**
 * The app's own piece set, drawn on a 100 × 100 grid: soft, rounded shapes with
 * a coloured accent. Colours come from styles.css, gradients from <PieceDefs>.
 */
const BASE = <path d="M19 89c0-7 6-10 13-12h36c7 2 13 5 13 12 0 2-1 3-3 3H22c-2 0-3-1-3-3z" />;

const SHAPES: Record<string, ReactNode> = {
  P: (
    <>
      <path d="M42 52h16c0 11 5 17 11 26H31c6-9 11-15 11-26z" />
      <path d="M25 89c0-7 4-10 10-12h30c6 2 10 5 10 12 0 2-1 3-3 3H28c-2 0-3-1-3-3z" />
      <circle cx="50" cy="35" r="16" />
      <rect className="accent" x="35" y="49" width="30" height="8" rx="4" />
      <path className="shine" d="M40 34c0-5 3-8 7-9" />
    </>
  ),
  R: (
    <>
      <path d="M33 40h34l4 38H29z" />
      <path d="M24 17c0-2 1-3 3-3h8c2 0 3 1 3 3v6h7v-6c0-2 1-3 3-3h4c2 0 3 1 3 3v6h7v-6c0-2 1-3 3-3h8c2 0 3 1 3 3v17c0 5-4 8-9 8H33c-5 0-9-3-9-8z" />
      <rect className="accent" x="30" y="40" width="40" height="7" rx="3.5" />
      {BASE}
      <path className="shine" d="M39 54l-2 17" />
    </>
  ),
  N: (
    <>
      <path d="M30 78c-1-15 13-20 15-33-5 5-11 5-15 9-4 5-12 3-14-3-1-5 3-9 6-14 5-7 5-12 11-17l1-11c5 1 8 4 10 7l5-7c4 3 5 6 6 9 18 6 27 27 23 60z" />
      <path className="accent" d="M55 18c18 6 27 27 23 60H67c4-26-2-44-19-54z" />
      <circle className="dot" cx="36" cy="33" r="3.6" />
      <circle className="dot" cx="22" cy="48" r="1.9" />
      {BASE}
    </>
  ),
  B: (
    <>
      <path d="M41 62h18c1 7 4 11 9 16H32c5-5 8-9 9-16z" />
      <path d="M50 17c17 11 24 24 18 38-2 5-7 8-18 8s-16-3-18-8c-6-14 1-27 18-38z" />
      <circle className="accent" cx="50" cy="13" r="6.5" />
      <path className="cut" d="M61 27 49 43" />
      <rect className="accent" x="33" y="59" width="34" height="8" rx="4" />
      {BASE}
      <path className="shine" d="M38 48c-2-7 0-13 5-18" />
    </>
  ),
  Q: (
    <>
      <path d="M17 34l16 14 3-26 14 20 14-20 3 26 16-14-11 44H28z" />
      <circle className="accent" cx="16" cy="31" r="6" />
      <circle className="accent" cx="35.5" cy="19" r="6" />
      <circle className="accent" cx="64.5" cy="19" r="6" />
      <circle className="accent" cx="84" cy="31" r="6" />
      <rect className="accent" x="26" y="65" width="48" height="7" rx="3.5" />
      {BASE}
      <path className="shine" d="M29 52l3 9" />
    </>
  ),
  K: (
    <>
      <path className="accent" d="M46 5c0-1 1-2 2-2h4c1 0 2 1 2 2v6h6c1 0 2 1 2 2v4c0 1-1 2-2 2h-6v12h-8V19h-6c-1 0-2-1-2-2v-4c0-1 1-2 2-2h6z" />
      <path d="M50 34c13-12 36-8 34 11-1 13-10 19-13 33H29c-3-14-12-20-13-33-2-19 21-23 34-11z" />
      <path className="cut" d="M50 36v26" />
      <rect className="accent" x="27" y="65" width="46" height="7" rx="3.5" />
      {BASE}
      <path className="shine" d="M25 49c-2-7 2-12 9-12" />
    </>
  ),
};

const NAMES: Record<string, string> = { P: 'bonde', R: 'tårn', N: 'springer', B: 'løper', Q: 'dronning', K: 'konge' };

/** Gradients for the pieces. Rendered once, at the top of the app. */
export function PieceDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      {(['w', 'b'] as const).map((color) => (
        <linearGradient key={color} id={`piece-${color}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={`var(--piece-${color}-from)`} />
          <stop offset="1" stopColor={`var(--piece-${color}-to)`} />
        </linearGradient>
      ))}
    </svg>
  );
}

export function PieceImage({ color, type }: { color: 'w' | 'b'; type: string }) {
  return (
    <svg
      className={`piece piece-${color}`} viewBox="0 0 100 100" role="img" fill={`url(#piece-${color})`}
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
