import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { ThemeId } from '../puzzles/themes.ts';

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

const other = (color: Color): Color => (color === 'w' ? 'b' : 'w');

/**
 * Finds what a winning line is about, so the player can practise the same
 * thing. `moves` starts with the side that profits. Most specific theme first.
 */
export function findMotifs(fen: string, moves: string[]): ThemeId[] {
  const game = new Chess(fen);
  const player = game.turn();
  const found = new Set<ThemeId>();
  let removed: { defended: Set<string> } | null = null;

  for (let i = 0; i < Math.min(moves.length, 5); i++) {
    if (i % 2 === 1) {
      game.move(moves[i]!);
      continue;
    }
    const before = new Chess(game.fen());
    const move = game.move(moves[i]!);
    const number = i / 2 + 1;

    if (removed && move.captured && removed.defended.has(move.to)) found.add('capturingDefender');
    removed = move.captured ? { defended: defendedBy(before, move.to, other(player)) } : null;

    if (game.isCheckmate()) {
      if (isLadderMate(game)) found.add('ladderMate');
      if (isBackRankMate(game)) found.add('backRankMate');
      found.add(`mateIn${number}` as ThemeId);
      break;
    }
    // Later moves often just collect what the first ones won.
    if (number > 2) continue;
    const king = game.findPiece({ type: 'k', color: other(player) })[0]!;
    if (game.attackers(king, player).length > 1) found.add('doubleCheck');
    if (opensLine(before, game, move.from, move.to, player)) found.add('discoveredAttack');
    const line = lineTactic(game, move.to, player);
    if (line) found.add(line);
    if (countForkTargets(game, move.to, player) >= 2) found.add('fork');
  }
  if (isEndgame(fen)) found.add('endgame');
  return [...found];
}

/** At most a rook or two minor pieces each, besides pawns. */
export function isEndgame(fen: string): boolean {
  const board = fen.split(' ')[0]!;
  const count = (pattern: RegExp) => [...board.matchAll(pattern)].reduce((sum, [p]) => sum + VALUE[p.toLowerCase() as PieceSymbol], 0);
  return count(/[QRBN]/g) <= 9 && count(/[qrbn]/g) <= 9;
}

/** Worth attacking with a piece of this value: the king, something bigger, or something loose. */
function isTarget(game: Chess, square: Square, attacker: number, player: Color): boolean {
  const piece = game.get(square);
  if (!piece || piece.color === player) return false;
  if (piece.type === 'k' || VALUE[piece.type] > attacker) return true;
  return piece.type !== 'p' && game.attackers(square, other(player)).length === 0;
}

function countForkTargets(game: Chess, from: Square, player: Color): number {
  const attacker = VALUE[game.get(from)!.type];
  return game
    .board()
    .flat()
    .filter((cell) => cell && cell.color !== player && game.attackers(cell.square, player).includes(from) &&
      isTarget(game, cell.square, attacker === 100 ? 0 : attacker, player)).length;
}

/** The moved piece uncovers a line for a rook, bishop or queen behind it. */
function opensLine(before: Chess, after: Chess, from: Square, to: Square, player: Color): boolean {
  return after.board().flat().some((cell) => {
    if (!cell || cell.color === player) return false;
    const old = before.attackers(cell.square, player);
    return after.attackers(cell.square, player).some((attacker) => {
      const type = after.get(attacker)!.type;
      return attacker !== to && !old.includes(attacker) && 'rbq'.includes(type) &&
        isBetween(attacker, from, cell.square) && isTarget(after, cell.square, VALUE[type], player);
    });
  });
}

function isBetween(a: Square, middle: Square, b: Square): boolean {
  const [ax, ay, mx, my, bx, by] = [a, middle, b].flatMap(coordinates) as [number, number, number, number, number, number];
  const cross = (mx - ax) * (by - ay) - (my - ay) * (bx - ax);
  return cross === 0 && Math.sign(mx - ax) === Math.sign(bx - mx) && Math.sign(my - ay) === Math.sign(by - my);
}

/** Pin: the piece in front is worth less than the one behind. Skewer: the other way round. */
function lineTactic(game: Chess, from: Square, player: Color): 'pin' | 'skewer' | null {
  const { type } = game.get(from)!;
  const attacker = VALUE[type];
  const directions = type === 'b' ? DIAGONAL : type === 'r' ? STRAIGHT : type === 'q' ? [...DIAGONAL, ...STRAIGHT] : [];
  for (const [dx, dy] of directions) {
    const [front, back] = piecesAlong(game, from, dx, dy);
    if (!front || !back || front.color === player || back.color === player || front.type === 'p') continue;
    if (VALUE[front.type] > VALUE[back.type] && VALUE[front.type] > attacker &&
      (back.type !== 'p') && isTarget(game, back.square, attacker, player)) return 'skewer';
    if (VALUE[back.type] > VALUE[front.type] && VALUE[back.type] > attacker) return 'pin';
  }
  return null;
}

function piecesAlong(game: Chess, from: Square, dx: number, dy: number) {
  const pieces: { square: Square; type: PieceSymbol; color: Color }[] = [];
  let [x, y] = coordinates(from);
  while (pieces.length < 2) {
    x += dx;
    y += dy;
    if (x < 0 || x > 7 || y < 0 || y > 7) break;
    const at = toSquare(x, y);
    const piece = game.get(at);
    if (piece) pieces.push({ square: at, ...piece });
  }
  return pieces;
}

/** The pieces of `color` that lose a defender if the piece on `square` disappears. */
function defendedBy(game: Chess, square: Square, color: Color): Set<string> {
  return new Set(
    game.board().flat()
      .filter((cell) => cell && cell.color === color && cell.type !== 'k' && game.attackers(cell.square, color).includes(square))
      .map((cell) => cell!.square),
  );
}

function isBackRankMate(game: Chess): boolean {
  const loser = game.turn();
  const king = game.findPiece({ type: 'k', color: loser })[0]!;
  const [file, rank] = coordinates(king);
  if (rank !== (loser === 'w' ? 0 : 7)) return false;
  const onRank = game.attackers(king, other(loser)).some((sq) => sq[1] === king[1]);
  const front = [-1, 0, 1].map((d) => file + d).filter((f) => f >= 0 && f <= 7)
    .map((f) => game.get(toSquare(f, loser === 'w' ? 1 : 6)));
  return onRank && front.filter((piece) => piece?.color === loser).length >= 2;
}

/**
 * Ladder mate: a rook or queen mates along the edge, while another rook or
 * queen on the line next to it guards at least two of the king's flight squares.
 */
export function isLadderMate(game: Chess): boolean {
  if (!game.isCheckmate()) return false;
  const loser = game.turn();
  const winner = other(loser);
  const king = game.findPiece({ type: 'k', color: loser })[0]!;
  const isHeavy = (sq: Square) => 'rq'.includes(game.get(sq)!.type);
  const checkers = game.attackers(king, winner);
  const checker = checkers[0];
  if (checkers.length !== 1 || !checker || !isHeavy(checker)) return false;

  const [file, rank] = coordinates(king);
  const near = (n: number) => [n - 1, n, n + 1].filter((i) => i >= 0 && i <= 7);
  const guarded = (flight: Square[], onLine: (sq: Square) => boolean) => {
    const guards = flight
      .filter((sq) => game.get(sq)?.color !== loser)
      .flatMap((sq) => game.attackers(sq, winner).filter((guard) => guard !== checker && isHeavy(guard) && onLine(guard)));
    return guards.some((guard, i) => guards.indexOf(guard) !== i);
  };
  if ((rank === 0 || rank === 7) && checker[1] === king[1]) {
    const next = rank === 0 ? 1 : 6;
    if (guarded(near(file).map((f) => toSquare(f, next)), (sq) => coordinates(sq)[1] === next)) return true;
  }
  if ((file === 0 || file === 7) && checker[0] === king[0]) {
    const next = file === 0 ? 1 : 6;
    if (guarded(near(rank).map((r) => toSquare(next, r)), (sq) => coordinates(sq)[0] === next)) return true;
  }
  return false;
}

const coordinates = (square: Square): [file: number, rank: number] => [square.charCodeAt(0) - 97, Number(square[1]) - 1];
const toSquare = (file: number, rank: number) => `${String.fromCharCode(97 + file)}${rank + 1}` as Square;
