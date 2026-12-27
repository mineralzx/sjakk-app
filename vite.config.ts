import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base: the build works at any path, including
  // https://<user>.github.io/<repo>/, without knowing the repo name.
  // Runtime files (puzzles, later Stockfish) must be loaded through
  // import.meta.env.BASE_URL, never with a leading slash.
  base: './',
  plugins: [react()],
  // Licence texts for the bundled libraries, linked from "Om appen".
  build: { license: { fileName: 'licenses.md' } },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
