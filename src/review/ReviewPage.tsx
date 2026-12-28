import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PageHeader } from '../app/ui.tsx';
import { getBot } from '../play/bots.ts';
import { importedTitle, resultText } from '../play/result.ts';
import { GameReview } from './GameReview.tsx';

/** The review of a saved game, against a bot or pasted in. */
export function ReviewPage({ gameId }: { gameId: string }) {
  const { games, imports } = useData();
  const back = href('spill');
  const record = games.find(({ id }) => id === gameId);
  if (record) {
    const { name } = getBot(record.botId);
    return <GameReview game={{ moves: record.moves }} gameId={gameId} color={record.color} opponent={name} lead={resultText(record, name)} back={back} />;
  }
  const pasted = imports.find(({ id }) => id === gameId);
  if (pasted) {
    const { fen, moves, color, white, black } = pasted;
    return (
      <GameReview
        game={{ fen, moves }} gameId={gameId} color={color} opponent={color === 'w' ? black : white}
        lead={importedTitle(pasted)} back={back}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title="Partigransker" back={back} />
      <p>Fant ikke partiet.</p>
    </div>
  );
}
