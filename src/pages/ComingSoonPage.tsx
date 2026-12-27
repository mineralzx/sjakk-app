import { ROUTES } from '../app/router.ts';

export function ComingSoonPage({ title, text }: { title: string; text: string }) {
  return (
    <div className="page">
      <h1>{title}</h1>
      <p className="lead">{text}</p>
      <a className="button primary" href={ROUTES.puzzles}>Løs puzzles så lenge</a>
    </div>
  );
}
