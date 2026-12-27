/** Glicko-2, after http://www.glicko.net/glicko/glicko2.pdf */

export interface Rating {
  rating: number;
  /** How uncertain the rating is. About 95 % sure within ± 2 deviations. */
  deviation: number;
  volatility: number;
}

export interface GameResult {
  opponent: Pick<Rating, 'rating' | 'deviation'>;
  /** 1 for a win, 0.5 for a draw, 0 for a loss. */
  score: number;
}

export const START_DEVIATION = 350;
const START_VOLATILITY = 0.06;
const SCALE = 173.7178;
const TAU = 0.5;
/** Never get more certain than this, so the rating keeps following a player who improves. */
export const MIN_DEVIATION = 55;

export function newRating(rating: number, deviation = START_DEVIATION): Rating {
  return { rating, deviation, volatility: START_VOLATILITY };
}

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / Math.PI ** 2);

/** The chance that the player beats the opponent. */
export function expectedScore(player: Pick<Rating, 'rating'>, opponent: GameResult['opponent']): number {
  const factor = g(opponent.deviation / SCALE);
  return 1 / (1 + Math.exp((-factor * (player.rating - opponent.rating)) / SCALE));
}

export function updateRating(player: Rating, results: GameResult[]): Rating {
  const phi = player.deviation / SCALE;
  if (results.length === 0) {
    const deviation = Math.hypot(phi, player.volatility) * SCALE;
    return { ...player, deviation: Math.min(deviation, START_DEVIATION) };
  }

  let inverseVariance = 0;
  let sum = 0;
  for (const { opponent, score } of results) {
    const factor = g(opponent.deviation / SCALE);
    const expected = expectedScore(player, opponent);
    inverseVariance += factor ** 2 * expected * (1 - expected);
    sum += factor * (score - expected);
  }
  const variance = 1 / inverseVariance;
  const delta = variance * sum;

  const volatility = newVolatility(phi, player.volatility, variance, delta);
  const phiStar = Math.hypot(phi, volatility);
  const newPhi = 1 / Math.sqrt(1 / phiStar ** 2 + 1 / variance);
  return {
    rating: player.rating + SCALE * newPhi ** 2 * sum,
    deviation: Math.min(START_DEVIATION, Math.max(MIN_DEVIATION, newPhi * SCALE)),
    volatility,
  };
}

/** Step 5 in the paper: the Illinois algorithm. */
function newVolatility(phi: number, sigma: number, variance: number, delta: number): number {
  const a = Math.log(sigma ** 2);
  const f = (x: number) => {
    const ex = Math.exp(x);
    const total = phi ** 2 + variance + ex;
    return (ex * (delta ** 2 - total)) / (2 * total ** 2) - (x - a) / TAU ** 2;
  };
  let A = a;
  let B: number;
  if (delta ** 2 > phi ** 2 + variance) {
    B = Math.log(delta ** 2 - phi ** 2 - variance);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  while (Math.abs(B - A) > 1e-6) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA /= 2;
    }
    B = C;
    fB = fC;
  }
  return Math.exp(A / 2);
}
