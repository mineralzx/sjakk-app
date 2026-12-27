import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { dayKey, getData, replaceData, useData } from '../app/store.ts';
import { Status } from '../app/ui.tsx';
import { dropSession } from '../session/session.ts';
import { createBackup, readBackup } from '../storage/backup.ts';
import type { AppData } from '../storage/index.ts';

type Message = { tone: 'good' | 'bad'; title: string; text?: string };

/** Saves everything to a file, and gets it back. */
export function Backup() {
  const current = useData();
  const dialog = useRef<HTMLDialogElement>(null);
  const [found, setFound] = useState<AppData | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const status = useRef<HTMLDivElement>(null);

  // It may end up behind the tabs, or far down when the page gets longer after an import.
  useEffect(() => {
    void status.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);

  function download() {
    const url = URL.createObjectURL(new Blob([createBackup(getData())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sjakktrener-${dayKey()}.json`;
    link.click();
    // Some browsers read the file a little later.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage({ tone: 'good', title: 'Kopien er laget', text: 'Se etter filen blant nedlastingene dine, og ta vare på den.' });
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setMessage(null);
    try {
      setFound(readBackup(await file.text()));
      dialog.current?.showModal();
    } catch (error) {
      setMessage({ tone: 'bad', title: 'Kan ikke bruke filen', text: (error as Error).message });
    }
    input.value = ''; // So that the same file can be chosen again.
  }

  async function replace() {
    dialog.current?.close();
    try {
      await replaceData(found!);
      dropSession();
      setMessage({ tone: 'good', title: 'Fremgangen er hentet inn' });
    } catch (error) {
      console.error(error);
      setMessage({ tone: 'bad', title: 'Fikk ikke lagret', text: 'Nettleseren lar ikke appen lagre. Fremgangen din er som før.' });
    }
  }

  return (
    <>
      <h2>Sikkerhetskopi</h2>
      <section className="card">
        <p>Alt er lagret bare i denne nettleseren, og det kan bli slettet. Med en kopi får du det tilbake, også på en annen enhet.</p>
        <div className="backup-buttons">
          <button type="button" className="button" onClick={download}>Last ned kopi</button>
          <label className="button">
            Hent inn kopi
            <input type="file" accept=".json,application/json" onChange={choose} />
          </label>
        </div>
        {message && (
          <div ref={status} className="backup-status">
            <Status tone={message.tone} title={message.title}>{message.text && <p>{message.text}</p>}</Status>
          </div>
        )}
        <dialog ref={dialog} aria-labelledby="backup-title">
          <h2 id="backup-title">Bytte ut fremgangen din?</h2>
          {found && (
            <table className="backup-table">
              <thead><tr><td /><th scope="col">Nå</th><th scope="col">I filen</th></tr></thead>
              <tbody>
                {summary(current).map(([name, value], i) => (
                  <tr key={name}><th scope="row">{name}</th><td>{value}</td><td>{summary(found)[i]![1]}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <p>Alt du har nå, blir erstattet. Det kan ikke angres.</p>
          <div className="row">
            <button type="button" className="button" onClick={() => dialog.current?.close()}>Avbryt</button>
            <button type="button" className="button primary" onClick={() => void replace()}>Bytt ut</button>
          </div>
        </dialog>
      </section>
    </>
  );
}

function summary({ settings, ratings, attempts, lessons, games }: AppData): [name: string, value: string | number][] {
  const latest = [...attempts, ...lessons, ...games].reduce((time, item) => Math.max(time, item.time), 0);
  return [
    ['Sist brukt', latest ? new Date(latest).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Aldri'],
    ['Rating', settings.profile ? Math.round(ratings.puzzles.rating) : 'Ingen'],
    ['Puzzles', attempts.length],
    ['Leksjoner', lessons.length],
    ['Partier', games.length],
  ];
}
