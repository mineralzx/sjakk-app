import { href } from '../app/router.ts';
import { PageHeader, Status } from '../app/ui.tsx';
import { PuzzlePlayer } from './PuzzlePlayer.tsx';
import { getTheme } from './themes.ts';
import { ratingNote, useTraining, type TrainingMode } from './useTraining.ts';

export function TrainingPage({ mode }: { mode: TrainingMode }) {
  const { task, status, change, next, record } = useTraining(mode);
  const title = mode.kind === 'theme' ? getTheme(mode.theme).name : mode.kind === 'mistakes' ? 'Repeter feil' : 'Anbefalt for deg';

  if (status === 'ready' && task) {
    return (
      <PuzzlePlayer
        key={task.number} puzzle={task.puzzle} back={href('puzzles')} title={title}
        aside={mode.kind !== 'theme' && <span className="tag">{task.reason}</span>}
        onResult={record} onNext={next} note={ratingNote(change)}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title={title} back={href('puzzles')} />
      {status === 'loading' && <p role="status">Henter puzzles …</p>}
      {status === 'empty' && (
        <>
          <Status tone="good" title="Ingenting å repetere nå" >
            <p>Puzzles du bommer på, og feil fra partiene du gransker, kommer tilbake her etter 1, 3, 7 og 21 dager.</p>
          </Status>
          <a className="button primary" href={href('puzzles', 'anbefalt')}>Løs nye puzzles</a>
        </>
      )}
      {status === 'error' && (
        <>
          <Status tone="bad" title="Fikk ikke hentet puzzles"><p>Sjekk at du har nett, og prøv igjen.</p></Status>
          <button type="button" className="button primary" onClick={next}>Prøv igjen</button>
        </>
      )}
    </div>
  );
}
