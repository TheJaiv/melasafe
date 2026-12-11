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

- [ ] /status on the live site shows the current board after a push
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
