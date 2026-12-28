import { Chess, type Square } from 'chess.js';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import { play as playSound } from '../app/sound.ts';
import { moveSound } from './move-sound.ts';
import { PieceImage, pieces } from './pieces.tsx';

const PROMOTIONS = ['q', 'r', 'b', 'n'] as const;
const PROMOTION_NAMES = { q: 'Dronning', r: 'Tårn', b: 'Løper', n: 'Springer' };

interface BoardProps {
  fen: string;
  orientation: 'w' | 'b';
  lastMove?: { from: string; to: string } | null;
  /** Squares to point out, for hints. */
  marked?: string[];
  arrows?: { from: string; to: string; tone: 'good' | 'bad' | 'hint' }[];
  /** Something small on the corner of a square. */
  badge?: { square: string; content: ReactNode };
  /** Called with a legal move in UCI. Leave it out to lock the board. */
  onMove?: (uci: string) => void;
}

/** The top right corner of a square, as seen on the screen. */
function cornerOf(square: string, orientation: 'w' | 'b'): CSSProperties {
  const [file, rank] = [square.charCodeAt(0) - 97, Number(square[1])];
  const [column, row] = orientation === 'w' ? [file, 8 - rank] : [7 - file, rank - 1];
  return { left: `${12.5 * (column + 1)}%`, top: `${12.5 * row}%` };
}

/** The board used everywhere in the app: drag or tap to move, with promotion. */
export function Board({ fen, orientation, lastMove, marked = [], arrows = [], badge, onMove }: BoardProps) {
  const game = useMemo(() => new Chess(fen), [fen]);
  // Tied to the position, so they disappear by themselves when it changes.
  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [promotion, setPromotion] = useState<{ fen: string; from: string; to: string } | null>(null);

  const heard = useRef(fen);
  useEffect(() => {
    const sound = heard.current === fen ? null : moveSound(heard.current, fen);
    heard.current = fen;
    if (sound) playSound(sound);
  }, [fen]);

  const selected = onMove && selection?.fen === fen ? selection.square : null;
  const pending = onMove && promotion?.fen === fen ? promotion : null;
  const targets = useMemo(
    () => (selected ? game.moves({ square: selected, verbose: true }) : []),
    [game, selected],
  );

  function play(from: string, to: string): void {
    const move = game.moves({ square: from as Square, verbose: true }).find((m) => m.to === to);
    setSelection(null);
    if (!move) return;
    if (move.promotion) setPromotion({ fen, from, to });
    else onMove?.(from + to);
  }

  function clickSquare(square: Square) {
    if (!onMove || pending) return;
    if (selected && targets.some((move) => move.to === square)) play(selected, square);
    else if (square !== selected && game.get(square)?.color === game.turn()) setSelection({ fen, square });
    else setSelection(null);
  }

  const squareStyles: Record<string, CSSProperties> = {};
  const addStyle = (square: string, style: CSSProperties) => {
    squareStyles[square] = { ...squareStyles[square], ...style };
  };
  if (lastMove) {
    addStyle(lastMove.from, { backgroundColor: 'var(--board-last)' });
    addStyle(lastMove.to, { backgroundColor: 'var(--board-last)' });
  }
  if (game.isCheck()) {
    const king = game.findPiece({ type: 'k', color: game.turn() })[0]!;
    addStyle(king, { backgroundImage: 'radial-gradient(circle, var(--board-check) 35%, transparent 78%)' });
  }
  if (selected) addStyle(selected, { backgroundColor: 'var(--board-selected)' });
  for (const { to, captured } of targets) {
    addStyle(to, {
      backgroundImage: captured
        ? 'radial-gradient(circle, transparent 62%, var(--board-target) 64%)'
        : 'radial-gradient(circle, var(--board-target) 17%, transparent 19%)',
    });
  }
  for (const square of marked) addStyle(square, { boxShadow: 'inset 0 0 0 4px var(--board-hint)' });

  return (
    <div className="board" role="group" aria-label="Sjakkbrett" data-fen={fen}>
      <Chessboard
        options={{
          id: 'board',
          pieces,
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          allowDragging: Boolean(onMove) && !pending,
          allowDrawingArrows: false,
          arrows: arrows.map(({ from, to, tone }) => ({ startSquare: from, endSquare: to, color: `var(--arrow-${tone})` })),
          arrowOptions: { ...defaultArrowOptions, opacity: 0.88 },
          dragActivationDistance: 6,
          animationDurationInMs: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200,
          canDragPiece: ({ piece }) => piece.pieceType[0] === game.turn(),
          onPieceDrag: ({ square }) => square && setSelection({ fen, square: square as Square }),
          onPieceDragCancel: () => setSelection(null),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (targetSquare) play(sourceSquare, targetSquare);
            // The position is controlled by `fen`, so the piece moves when that does.
            return false;
          },
          onSquareClick: ({ square }) => clickSquare(square as Square),
          squareStyles,
          boardStyle: { borderRadius: 'var(--board-radius)', overflow: 'hidden' },
          lightSquareStyle: { backgroundColor: 'var(--board-light)' },
          darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
          dropSquareStyle: { boxShadow: 'inset 0 0 0 4px var(--board-target)' },
          lightSquareNotationStyle: { color: 'var(--board-ink)' },
          darkSquareNotationStyle: { color: 'var(--board-ink)' },
          alphaNotationStyle: { position: 'absolute', right: 2, bottom: 0, fontSize: 'var(--board-notation)', lineHeight: 1.2 },
          numericNotationStyle: { position: 'absolute', left: 2, top: 0, fontSize: 'var(--board-notation)', lineHeight: 1.2 },
        }}
      />
      {badge && <span className="board-badge" style={cornerOf(badge.square, orientation)}>{badge.content}</span>}
      {pending && (
        <div className="promotion" role="dialog" aria-label="Velg brikke">
          <p>Bonden blir til</p>
          <div className="promotion-choices">
            {PROMOTIONS.map((type) => (
              <button
                key={type} type="button" autoFocus={type === 'q'}
                onClick={() => {
                  setPromotion(null);
                  onMove?.(pending.from + pending.to + type);
                }}
              >
                <PieceImage color={game.turn()} type={type.toUpperCase()} />
                {PROMOTION_NAMES[type]}
              </button>
            ))}
          </div>
          <button type="button" className="button quiet" onClick={() => setPromotion(null)}>Avbryt</button>
        </div>
      )}
    </div>
  );
}
