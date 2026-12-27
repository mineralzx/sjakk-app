import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PageHeader } from '../app/ui.tsx';
import { getBot } from '../play/bots.ts';
import { resultText } from '../play/result.ts';
import { GameReview } from './GameReview.tsx';

/** The review of a saved game. */
export function ReviewPage({ gameId }: { gameId: string }) {
  const record = useData().games.find(({ id }) => id === gameId);
  if (!record) {
    return (
      <div className="page">
        <PageHeader title="Partigransker" back={href('spill')} />
        <p>Fant ikke partiet.</p>
      </div>
    );
  }
  const { name } = getBot(record.botId);
  return <GameReview game={{ moves: record.moves }} color={record.color} opponent={name} lead={resultText(record, name)} back={href('spill')} />;
}
