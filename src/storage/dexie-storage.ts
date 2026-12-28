import { Dexie, type EntityTable } from 'dexie';
import { EMPTY_DATA, type AppData, type AppStorage, type ListKey, type SingleKey } from './types.ts';

const SINGLE_KEYS: SingleKey[] = ['settings', 'ratings', 'records', 'currentGame', 'sessionDays'];
const LIST_KEYS: ListKey[] = ['attempts', 'reviews', 'lessons', 'games', 'imports'];

type Database = Dexie & { single: EntityTable<{ key: SingleKey; value: unknown }, 'key'> } & {
  [K in ListKey]: EntityTable<{ id: string; time?: number }, 'id'>;
};

export function createDexieStorage(name = 'sjakktrener'): AppStorage {
  const db = new Dexie(name) as Database;
  db.version(1).stores({ single: 'key', attempts: 'id, time', reviews: 'id', lessons: 'id', games: 'id, time' });
  db.version(2).stores({ imports: 'id, time' });

  return {
    async load() {
      const data: AppData = { ...EMPTY_DATA };
      for (const { key, value } of await db.single.toArray()) Object.assign(data, { [key]: value });
      data.settings = { ...EMPTY_DATA.settings, ...data.settings };
      const [attempts, reviews, lessons, games, imports] = await Promise.all([
        db.attempts.orderBy('time').toArray(),
        db.reviews.toArray(),
        db.lessons.toArray(),
        db.games.orderBy('time').toArray(),
        db.imports.orderBy('time').toArray(),
      ]);
      return Object.assign(data, { attempts, reviews, lessons, games, imports });
    },
    async save(key, value) {
      await db.single.put({ key, value });
    },
    async put(list, item) {
      await db[list].put(item);
    },
    async remove(list, id) {
      await db[list].delete(id);
    },
    async replaceAll(data) {
      await db.transaction('rw', db.tables, async () => {
        await Promise.all(db.tables.map((table) => table.clear()));
        await db.single.bulkPut(SINGLE_KEYS.map((key) => ({ key, value: data[key] })));
        for (const list of LIST_KEYS) await db[list].bulkPut(data[list]);
      });
    },
  };
}
