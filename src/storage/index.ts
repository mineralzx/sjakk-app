import { createLocalStorage } from './local-storage.ts';
import type { AppStorage } from './types.ts';

export * from './types.ts';

/** The storage the app uses. Swap the implementation here. */
export const storage: AppStorage = createLocalStorage(() => window.localStorage);
