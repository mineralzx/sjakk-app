import { PieceImage } from '../board/pieces.tsx';
import type { Bot } from './bots.ts';

export function BotAvatar({ bot }: { bot: Bot }) {
  return (
    <span className="avatar" style={{ background: bot.color }} aria-hidden="true">
      <PieceImage color="w" type={bot.piece} />
    </span>
  );
}
