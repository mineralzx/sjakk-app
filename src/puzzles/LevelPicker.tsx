import { LEVELS, type LevelId } from './pick.ts';

export function LevelPicker({ value, onChange }: { value: LevelId; onChange: (level: LevelId) => void }) {
  return (
    <fieldset className="levels">
      <legend>Nivå</legend>
      <div className="level-list">
        {LEVELS.map(({ id, name, min, max }) => (
          <label key={id}>
            <input type="radio" name="level" value={id} checked={id === value} onChange={() => onChange(id)} />
            <span>{name}</span>
            <span className="level-range">{min}–{max}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
