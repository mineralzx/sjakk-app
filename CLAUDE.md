# Sjakktrener

A PWA that teaches chess and adapts to the player's level. The full spec is in [SPEC.md](SPEC.md) (Norwegian). Read the part for the current phase before starting.

**Status:** phase 1 (board, puzzles, deploy) is built. Next is phase 2, but only when the user writes «neste fase».

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server. Add `-- --host` to open it on a phone on the same network |
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build in `dist/` |
| `npm run test:e2e` | Playwright against `dist/`, so build first. Uses the installed Chrome |
| `npm run puzzles -- <file>` | Rebuilds `public/puzzles/` from `lichess_db_puzzle.csv.zst` |

## Structure

- `src/app/` – hash router and icons
- `src/board/` – the shared board (drag, tap, promotion), our own piece set, Norwegian notation
- `src/puzzles/` – puzzle logic (`solver.ts`, `pick.ts` are pure functions) and UI
- `src/pages/` – simple pages
- `src/storage/` – all saved data goes through the `AppStorage` interface
- `scripts/` – builds the puzzle files. `puzzle-selection.ts` is pure and tested
- `public/puzzles/` – generated. Do not edit by hand
- `e2e/` – Playwright tests

## Rules

- One phase at a time. Stop after each, explain briefly what was made and how to test it, and wait for «neste fase».
- Before saying something is done: run typecheck, tests and build, and look at the app at 390 px width.
- Small, clear Git commits. Ask before creating a GitHub repo and before the first push.
- All text in the app is Norwegian bokmål. Code, file names and commits are in English.
- `chess.js` decides legal moves, mate and stalemate. Never write our own rules.
- Load runtime files through `import.meta.env.BASE_URL`, never with a leading slash, or they break on GitHub Pages.
- Choose simple solutions. No new libraries without a good reason.
- Unclear but easy to change later: choose, and tell the user. Ask only when it is hard to undo.
- Unsure about a chess point: check it with Stockfish instead of guessing.
- Do not copy the logo, pieces or look of Chess.com or Lichess.
- The project is GPL-3.0 because of Stockfish. Tell the user if they ask to close the code or sell the app.
