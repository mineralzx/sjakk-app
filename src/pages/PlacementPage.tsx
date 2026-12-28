import { useCallback, useRef, useState, type FormEvent } from 'react';
import {
  PLACEMENT_LENGTH, placementEstimate, placementNext, placementResult, placementStart,
  type Experience, type PlacementAnswer,
} from '../adaptive/placement.ts';
import type { Rating } from '../adaptive/glicko2.ts';
import { go, href } from '../app/router.ts';
import { finishPlacement, startAsBeginner, useData } from '../app/store.ts';
import { PageHeader, ProgressBar, Status } from '../app/ui.tsx';
import { PieceImage } from '../board/pieces.tsx';
import { findPuzzle } from '../puzzles/load.ts';
import { PuzzlePlayer } from '../puzzles/PuzzlePlayer.tsx';
import { getTheme, type ThemeId } from '../puzzles/themes.ts';
import type { Puzzle } from '../puzzles/types.ts';

const CHOICES: { id: Experience; piece: string; name: string; text: string }[] = [
  { id: 'none', piece: 'P', name: 'Kan ikke reglene', text: 'Du går rett til regelkurset' },
  { id: 'rules', piece: 'N', name: 'Kan reglene', text: 'Vet hvordan brikkene går' },
  { id: 'sometimes', piece: 'R', name: 'Spiller av og til', text: 'Kjenner noen triks' },
  { id: 'often', piece: 'Q', name: 'Spiller mye', text: 'Spiller ofte eller i klubb' },
];

const TEXTS = { right: 'Neste blir litt vanskeligere.', wrong: 'Neste blir litt lettere.' };

interface Test {
  experience: Experience;
  start: Rating;
  answers: PlacementAnswer[];
  puzzle: Puzzle;
}

export function PlacementPage() {
  const [test, setTestState] = useState<Test | null>(null);
  // «Vet ikke» records an answer and moves on in the same click, before React renders again.
  const latest = useRef<Test | null>(null);
  function setTest(next: Test) {
    latest.current = next;
    setTestState(next);
  }
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  async function serve(state: Omit<Test, 'puzzle'>) {
    setFailed(false);
    const { theme, target } = placementNext(placementEstimate(state.start, state.answers), state.answers.length);
    try {
      const puzzle = await findPuzzle(target, theme, state.answers.map((a) => a.puzzle.id));
      setTest({ ...state, puzzle });
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }

  function choose(experience: Experience, knownRating?: number) {
    if (experience === 'none') {
      startAsBeginner();
      go('laer');
      return;
    }
    setLoading(true);
    void serve({ experience, start: placementStart(experience, knownRating), answers: [] }).finally(() => setLoading(false));
  }

  const next = useCallback(() => {
    if (!latest.current) return;
    const { experience, start, answers } = latest.current;
    if (answers.length < PLACEMENT_LENGTH) {
      void serve(latest.current);
      return;
    }
    finishPlacement(experience, start, answers, placementResult(start, answers));
    setDone(true);
  }, []);

  if (failed) {
    return (
      <div className="page">
        <Status tone="bad" title="Fikk ikke hentet oppgavene"><p>Sjekk at du har nett, og prøv igjen.</p></Status>
        <button type="button" className="button primary" onClick={() => (test ? void serve(test) : setFailed(false))}>Prøv igjen</button>
      </div>
    );
  }
  if (done) return <PlacementSummary />;
  if (!test) return <ChooseExperience onChoose={choose} busy={loading} />;

  const number = test.answers.findIndex((a) => a.puzzle.id === test.puzzle.id) + 1 || test.answers.length + 1;
  return (
    <PuzzlePlayer
      key={test.puzzle.id} test={TEXTS} puzzle={test.puzzle} back={href()} title="Nivåtest"
      aside={<><ProgressBar value={number - 1} max={PLACEMENT_LENGTH} label="Hvor langt du er kommet" /><span className="tag">{number} av {PLACEMENT_LENGTH}</span></>}
      onResult={(result) => {
        if (test.answers.some((a) => a.puzzle.id === test.puzzle.id)) return;
        setTest({ ...test, answers: [...test.answers, { puzzle: test.puzzle, correct: result === 'solved' }] });
      }}
      onNext={next}
    />
  );
}

function ChooseExperience({ onChoose, busy }: { onChoose: (experience: Experience, knownRating?: number) => void; busy: boolean }) {
  const [rating, setRating] = useState('');
  const known = Number(rating);
  const valid = Number.isInteger(known) && known >= 100 && known <= 3200;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) onChoose(known < 1000 ? 'rules' : known < 1500 ? 'sometimes' : 'often', known);
  }

  return (
    <div className="page">
      <PageHeader title="Hvor godt kan du sjakk?" lead="Velg det som passer best. Så finner vi nivået ditt med 12 korte oppgaver." />
      <div className="choice-grid">
        {CHOICES.map(({ id, piece, name, text }) => (
          <button key={id} type="button" className="choice" disabled={busy} onClick={() => onChoose(id)}>
            <PieceImage color="b" type={piece} />
            <span><strong>{name}</strong><span>{text}</span></span>
          </button>
        ))}
      </div>
      <form className="known-rating" onSubmit={submit}>
        <label className="field" htmlFor="known-rating">Har du rating fra Lichess eller Chess.com?</label>
        <div className="row">
          <input
            id="known-rating" type="number" inputMode="numeric" min="100" max="3200" placeholder="For eksempel 1200"
            value={rating} onChange={(event) => setRating(event.target.value)}
          />
          <button type="submit" className="button" disabled={!valid || busy}>Start her</button>
        </div>
      </form>
    </div>
  );
}

export function PlacementSummary() {
  const { profile } = useData().settings;
  const test = profile?.test;
  if (!test) return null;
  const list = (themes: ThemeId[]) => themes.map((id) => <li key={id}>{getTheme(id).name}</li>);
  return (
    <div className="page">
      <PageHeader title="Her er nivået ditt" />
      <div className="hero">
        <p className="hero-number">omtrent {test.rating} <small>(±{test.uncertainty})</small></p>
        <p>Dette er appens eget anslag. Det er ikke det samme som rating fra FIDE, Lichess eller Chess.com.</p>
      </div>
      <div className="two-columns">
        <section className="card"><h2>Du er god på</h2><ul className="plain-list">{list(test.strengths)}</ul></section>
        <section className="card"><h2>Øv mer på</h2><ul className="plain-list">{list(test.weaknesses)}</ul></section>
      </div>
      <p className="note">Nå velger appen oppgaver ut fra dette. Nivået justeres hver gang du løser noe.</p>
      <a className="button primary wide" href={href()}>Kom i gang</a>
    </div>
  );
}
