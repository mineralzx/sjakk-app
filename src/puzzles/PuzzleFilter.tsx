import { useEffect, useRef, useState } from 'react';
import type { Settings } from '../storage/index.ts';
import { LevelPicker } from './LevelPicker.tsx';
import type { ThemeChoice } from './pick.ts';
import { THEMES } from './themes.ts';

interface PuzzleFilterProps {
  settings: Settings;
  onSave: (patch: Partial<Settings>) => void;
  /** With onClose the filter is a dialog, without it is part of the page. */
  onClose?: () => void;
}

export function PuzzleFilter({ settings, onSave, onClose }: PuzzleFilterProps) {
  const [level, setLevel] = useState(settings.puzzleLevel);
  const [theme, setTheme] = useState<ThemeChoice>(settings.puzzleTheme);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => dialog.current?.showModal(), []);

  const form = (
    <form
      className="filter"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ puzzleLevel: level, puzzleTheme: theme });
      }}
    >
      <h2>Velg puzzles</h2>
      <LevelPicker value={level} onChange={setLevel} />
      <label className="field">
        <span>Tema</span>
        <select value={theme} onChange={(event) => setTheme(event.target.value as ThemeChoice)}>
          <option value="all">Alle temaer</option>
          {THEMES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <div className="filter-actions">
        {onClose && <button type="button" className="button" onClick={onClose}>Avbryt</button>}
        <button type="submit" className="button primary">Bruk valgene</button>
      </div>
    </form>
  );

  return onClose ? <dialog ref={dialog} onClose={onClose} aria-label="Velg puzzles">{form}</dialog> : form;
}
