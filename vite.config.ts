import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base: the build works at any path, including
  // https://<user>.github.io/<repo>/, without knowing the repo name.
  // Runtime files (puzzles, Stockfish) must be loaded through
  // import.meta.env.BASE_URL, never with a leading slash.
  base: './',
  plugins: [
    react(),
    VitePWA({
      // A new version takes over the next time the app is opened, never in the middle of a game.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        id: './',
        name: 'Sjakktrener',
        short_name: 'Sjakktrener',
        description: 'Lær sjakk med oppgaver, kurs og motstandere på ditt nivå.',
        lang: 'nb',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f8f5ff',
        theme_color: '#6636e0',
        categories: ['education', 'games'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything, also the puzzles and the engine (about 3 MB to download),
        // so the whole app works without a connection after the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,wasm,txt,md}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  // Licence texts for the bundled libraries, linked from "Om appen".
  build: { license: { fileName: 'licenses.md' } },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
