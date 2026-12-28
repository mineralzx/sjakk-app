# Sjakktrener

A PWA that teaches chess and adapts to the player's level. The full spec is in [SPEC.md](SPEC.md) (Norwegian).

**Status:** all six phases in the spec are built. The app is live at https://mineralzx.github.io/sjakk-app/, and the repo `mineralzx/sjakk-app` is public. Every push to `main` runs all tests and then publishes.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server. Add `-- --host` to open it on a phone on the same network |
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Unit tests (Vitest), including Stockfish checks of all lessons and openings |
| `npm run build` | Production build in `dist/` |
| `npm run test:e2e` | Playwright against `dist/`, so build first. Uses the installed Chrome |
| `npm run videos` | Checks the video links against YouTube and fills in titles |
| `npm run puzzles -- <file>` | Rebuilds `public/puzzles/` from `lichess_db_puzzle.csv.zst` |

## Structure

- `src/app/` – hash router, store (the player's data in memory), shared UI and icons. `sound.ts` makes all sounds with Web Audio, no files
- `src/adaptive/` – Glicko-2, level test, what to serve next, repetition. Pure functions, no UI
- `src/board/` – the shared board (drag, tap, promotion), our own piece set, Norwegian notation
- `src/puzzles/` – puzzle logic (`solver.ts`, `pick.ts` are pure functions) and UI. `StreakPage.tsx` is the puzzle streak
- `src/engine/` – Stockfish in a Web Worker, detection of tactics
- `src/play/` – bots, games, and positions to play on from. Bot strength is tuned in `bot-move.ts`. `clock.ts` is the chess clock, `practice.ts` makes a bot follow the lines of an opening (pure functions)
- `src/review/` – the game reviewer. `verdict.ts` decides what is brilliant, good or a blunder (pure functions, limits at the top). `mistakes.ts` makes puzzles of the player's mistakes, `pgn.ts` reads pasted games
- `src/lessons/`, `src/openings/` – lesson player and opening trainer. `types.ts` describes the content files
- `src/endgames/` – endgames to play against the engine, on top of the play task in `src/lessons/`
- `src/session/`, `src/progress/` – the daily session (`plan.ts` decides what is in it), progress, export and import. `week.ts` makes the weekly report
- `src/content/` – lessons, openings, endgames, bots, positions and videos as JSON, made to be edited by hand
- `src/pages/` – home, level test and settings
- `src/storage/` – all saved data goes through the `AppStorage` interface
- `scripts/` – builds the puzzle files, copies Stockfish to `public/stockfish/` (not in Git), and checks content
- `public/puzzles/` – generated. Do not edit by hand
- `e2e/` – Playwright tests

## Rules

- Before saying something is done: run typecheck, tests and build, and look at the app at 390 px width.
- Small, clear Git commits. Work on a branch, and ask before pushing to `main`, because that publishes the app.
- All text in the app is Norwegian bokmål. Code, file names and commits are in English.
- `chess.js` decides legal moves, mate and stalemate. Never write our own rules.
- After changing anything in `src/content/`: run `npx vitest run src/lessons/content.test.ts -t "Taktikk"` (or the opening's name in `src/openings/content.test.ts`, `src/endgames/content.test.ts` with the endgame's id, or `src/play/positions.test.ts` for positions). Fix the content, not the test.
- Lesson, opening, line and endgame ids are part of saved data. Do not rename them.
- Videos: one or two specific videos per lesson and opening in `videos.json`, GothamChess first, then other well-known chess channels. Never a search link, never an invented one: add only the `url` and run `npm run videos`, which checks it and fills in title and channel.
- Load runtime files through `import.meta.env.BASE_URL`, never with a leading slash, or they break on GitHub Pages.
- Choose simple solutions. No new libraries without a good reason.
- Unclear but easy to change later: choose, and tell the user. Ask only when it is hard to undo.
- Unsure about a chess point: check it with Stockfish instead of guessing.
- Do not copy the logo, pieces or look of Chess.com or Lichess.
- The project is GPL-3.0 because of Stockfish. Tell the user if they ask to close the code or sell the app.
