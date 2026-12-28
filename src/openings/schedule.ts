import { dueReviews, lineReviewId, type Review } from '../adaptive/repetition.ts';
import { getLine } from './openings.ts';
import type { Opening, OpeningLine } from './types.ts';

export type ReviewStatus = { kind: 'new' } | { kind: 'due' } | { kind: 'waiting'; days: number };

export const lineStatus = (reviews: Review[], openingId: string, lineId: string, now: number) =>
  reviewStatus(reviews, lineReviewId(openingId, lineId), now);

/** Works for everything that comes back. */
export function reviewStatus(reviews: Review[], reviewId: string, now: number): ReviewStatus {
  const review = reviews.find(({ id }) => id === reviewId);
  if (!review) return { kind: 'new' };
  return review.due <= now ? { kind: 'due' } : { kind: 'waiting', days: daysUntil(review.due, now) };
}

/** Whole days on the calendar, so tonight to tomorrow morning is one. */
export function daysUntil(time: number, now: number): number {
  const midnight = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  // Rounded because a day is 23 or 25 hours when the clocks change.
  return Math.round((midnight(time) - midnight(now)) / 86_400_000);
}

export const inDays = (days: number) => (days <= 0 ? 'i dag' : days === 1 ? 'i morgen' : `om ${days} dager`);

/** The lines to repeat now, oldest first. Lines that are no longer in the app are left out. */
export function dueLines(reviews: Review[], now: number): { opening: Opening; line: OpeningLine }[] {
  return dueReviews(reviews, now).flatMap((review) => {
    const found = review.kind === 'line' && getLine(review.opening, review.line);
    return found ? [found] : [];
  });
}

export function countPractised(reviews: Review[], openings: Opening[]): { practised: number; total: number } {
  const ids = openings.flatMap(({ id, lines }) => lines.map((line) => lineReviewId(id, line.id)));
  const saved = new Set(reviews.map(({ id }) => id));
  return { practised: ids.filter((id) => saved.has(id)).length, total: ids.length };
}
