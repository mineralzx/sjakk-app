import { ROUTES } from '../app/router.ts';
import { LevelPicker } from '../puzzles/LevelPicker.tsx';
import type { Settings } from '../storage/index.ts';

export function HomePage({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  return (
    <div className="page">
      <h1>Klar for sjakk?</h1>
      <p className="lead">Velg nivå og løs puzzles fra ekte partier.</p>
      <LevelPicker value={settings.puzzleLevel} onChange={(puzzleLevel) => onChange({ puzzleLevel })} />
      <a className="button primary wide" href={ROUTES.puzzles}>Løs puzzles</a>
      <p className="note">
        Tallene er rating for puzzles på Lichess. Usikker? Start på Nybegynner og gå opp når det blir for lett.
      </p>
      <p className="note"><a href={ROUTES.about}>Om appen og utseende</a></p>
    </div>
  );
}
