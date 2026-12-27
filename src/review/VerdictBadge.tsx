import type { ReactNode } from 'react';
import { CheckIcon, LearnIcon, StarIcon } from '../app/icons.tsx';
import type { Verdict } from './verdict.ts';

/** The usual signs for good and bad moves in chess books, and a picture for the rest. */
const SIGNS: Record<Verdict, ReactNode> = {
  brilliant: '!!', great: '!', best: <StarIcon />, good: <CheckIcon />, book: <LearnIcon />, inaccuracy: '?!', mistake: '?', blunder: '??',
};

/** Only a sign and a colour, so the name of the verdict must stand beside it. */
export const VerdictBadge = ({ verdict }: { verdict: Verdict }) => (
  <span className="verdict-badge" data-verdict={verdict} aria-hidden="true">{SIGNS[verdict]}</span>
);
