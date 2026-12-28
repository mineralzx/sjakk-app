import queensGambitDeclined from '../content/openings/avslatt-dronninggambit.json';
import caroKann from '../content/openings/caro-kann.json';
import queensGambit from '../content/openings/dronninggambit.json';
import e5 from '../content/openings/e5.json';
import english from '../content/openings/engelsk.json';
import french from '../content/openings/fransk.json';
import italian from '../content/openings/italiensk.json';
import kingsIndian from '../content/openings/kongeindisk.json';
import london from '../content/openings/london.json';
import sicilian from '../content/openings/siciliansk.json';
import scandinavian from '../content/openings/skandinavisk.json';
import scotch from '../content/openings/skotsk.json';
import slav from '../content/openings/slavisk.json';
import spanish from '../content/openings/spansk.json';
import vienna from '../content/openings/wiener.json';
import type { Opening, OpeningLine } from './types.ts';

export const OPENINGS = [
  italian, london, vienna, scotch, queensGambit, spanish, english,
  e5, queensGambitDeclined, scandinavian, caroKann, french, slav, sicilian, kingsIndian,
] as Opening[];

export const getOpening = (id: string): Opening | undefined => OPENINGS.find((opening) => opening.id === id);

/** What Black's opening is an answer to. Null when the player has White and starts. */
export const answerTo = ({ color, lines }: Opening): string | null => (color === 'b' ? `1.${lines[0]!.moves[0]!.move.slice(2)}` : null);

export function getLine(openingId: string, lineId: string): { opening: Opening; line: OpeningLine } | undefined {
  const opening = getOpening(openingId);
  const line = opening?.lines.find(({ id }) => id === lineId);
  return opening && line && { opening, line };
}

/** Few and simple openings for new players, more for stronger ones. */
export function recommendedOpenings(rating: number, openings: Opening[] = OPENINGS): Opening[] {
  const perColor = rating < 1100 ? 1 : rating < 1500 ? 2 : Infinity;
  return (['w', 'b'] as const).flatMap((color) => {
    const own = openings.filter((opening) => opening.color === color).sort((a, b) => a.level - b.level);
    const fitting = own.filter(({ level }) => level <= rating);
    // Always at least one for each colour, the simplest.
    return (fitting.length ? fitting : own.slice(0, 1)).slice(0, perColor);
  });
}
