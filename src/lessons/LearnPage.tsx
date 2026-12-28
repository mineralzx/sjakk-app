import { dueReviews } from '../adaptive/repetition.ts';
import { CheckIcon, CrownIcon, ForwardIcon, LearnIcon, OpeningIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader, ProgressBar, Status } from '../app/ui.tsx';
import type { LessonResult } from '../storage/index.ts';
import { COURSES, getCourseOf } from './courses.ts';
import './lessons.css';
import { nextLesson } from './recommend.ts';
import type { Course } from './types.ts';

export function LearnPage() {
  const data = useData();
  const next = nextLesson(data);
  const endgamesDue = dueReviews(data.reviews, Date.now()).filter(({ kind }) => kind === 'endgame').length;
  const latest = data.lessons.reduce<LessonResult | null>((a, b) => (a && a.time > b.time ? a : b), null);
  // Open what the player needs now, so nobody has to scroll past the rest.
  const open = [next, latest].map((lesson) => lesson && getCourseOf(lesson.id));

  return (
    <div className="page">
      <PageHeader title="Lær" lead="Korte leksjoner der du prøver selv på brettet." />
      {next ? (
        <a className="feature" href={href('laer', 'kurs', next.id)}>
          <span className="link-card-icon"><LearnIcon /></span>
          <span>
            <strong>{next.title}</strong>
            <span>Neste leksjon for deg. {next.summary}</span>
          </span>
        </a>
      ) : (
        <Status tone="good" title="Du har tatt alle leksjonene"><p>Ta dem gjerne igjen, eller øv på åpninger og puzzles.</p></Status>
      )}
      <LinkCard href={href('laer', 'apninger')} icon={<OpeningIcon />} title="Åpninger">
        Lær de første trekkene, og hvorfor de spilles
      </LinkCard>
      <LinkCard href={href('laer', 'sluttspill')} icon={<CrownIcon />} title="Øv på sluttspill" badge={endgamesDue || undefined}>
        Vinn de viktigste mot Stockfish til de sitter
      </LinkCard>
      <h2>Kurs</h2>
      {COURSES.map((course) => (
        <CourseCard key={course.id} course={course} results={data.lessons} nextId={next?.id} open={open.includes(course)} />
      ))}
    </div>
  );
}

function CourseCard({ course, results, nextId, open }: { course: Course; results: LessonResult[]; nextId?: string; open: boolean }) {
  const { title, description, lessons } = course;
  const resultOf = new Map(results.map((result) => [result.id, result]));
  const done = lessons.filter(({ id }) => resultOf.has(id)).length;
  const finished = done > 0 && done === lessons.length;
  return (
    <details className="course" open={open}>
      <summary>
        <strong>{title}</strong>
        <span className="course-progress">{finished ? <><CheckIcon /> Ferdig</> : `${done} av ${lessons.length}`}</span>
        <ForwardIcon />
        <span className="course-description">{description}</span>
        {done > 0 && !finished && <ProgressBar value={done} max={lessons.length} label={`Fullført i ${title}`} />}
      </summary>
      <ul className="plain-list">
        {lessons.map(({ id, title: name, summary }) => {
          const result = resultOf.get(id);
          return (
            <li key={id}>
              <a className="lesson-link" href={href('laer', 'kurs', id)}>
                <span className={`lesson-mark${result ? ' done' : ''}`}>{result && <CheckIcon />}</span>
                <span>
                  <strong>{name}</strong>
                  <span>{result ? `Ferdig. ${result.firstTry} av ${result.tasks} på første forsøk` : summary}</span>
                </span>
                {id === nextId && <span className="tag">Neste</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
