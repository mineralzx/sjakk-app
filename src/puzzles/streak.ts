/** How much easier the first puzzle is than the player's level, and how much harder each new one gets. */
const HEAD_START = 400;
const STEP = 30;
const EASIEST = 400;

/** The rating of the next puzzle in a streak. */
export const streakTarget = (rating: number, solved: number) => Math.max(EASIEST, rating - HEAD_START) + STEP * solved;
