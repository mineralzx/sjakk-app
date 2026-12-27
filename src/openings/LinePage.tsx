/** Trains one line, or all lines that are due when `lineId` is missing. */
export function LinePage({ openingId, lineId }: { openingId?: string; lineId?: string }) {
  return <p>{openingId} {lineId}</p>;
}
