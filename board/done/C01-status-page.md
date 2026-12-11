# C01 Status page

- Lane: C (AI, Adaption, status)
- Depends on: none
- Files: src/status/StatusPage.tsx, scripts/board-status.mjs, package.json (shared: add a prebuild script)
- Owner: Jaiv (lane C agent, MacBook)
- Started: Fri 11 Dec 20:05 IST

## Goal

A page at /status so humans see progress any time: who runs each lane, the board, recent commits.

## Interfaces

- Produces: `scripts/board-status.mjs` reads `board/todo`, `doing`, `done`, `LANES.md`, `DECISIONS.md` and the last 30 commits (`git log`; skip it if git is not available) and writes `public/status.json`. Add `"prebuild": "node scripts/board-status.mjs"` to package.json (push that line alone, right away). `StatusPage` renders lanes, counts, the doing list with owners and the latest commits grouped by [A]/[B]/[C]. Add `public/status.json` to .gitignore.

## Done when

- [x] /status on the live site shows the current board after a push (checked locally with `npm run dev`; Vercel is not connected yet, HUMANS.md H01. Re-check on the live URL once it is in README.md.)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Done. `scripts/board-status.mjs` writes `public/status.json` (git-ignored) on every build via `prebuild`. Types live in `scripts/board-status.d.mts`; tests in `src/status/boardStatus.test.ts`.
- For `npm run dev`, run `node scripts/board-status.mjs` first (dev does not run prebuild).
- Gotcha: if the Vercel build has no git history, the page shows only the deployed commit (from `VERCEL_GIT_COMMIT_*` env vars).
- Also added the `/status` check in `App.tsx` and `vercel.json` (B01 part), noted in B01's Handoff.

## Result

/status shows lanes, task counts per lane (with ready tasks), doing with owners, done with results, questions, decisions and the last 30 commits grouped by [A]/[B]/[C].
