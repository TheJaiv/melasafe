# B01 App shell and /status route

- Lane: B (app)
- Depends on: none
- Files: src/App.tsx, src/app/Shell.tsx, src/app/Steps.tsx, src/index.css
- Owner: Riya (lane B agent)
- Started: Fri 11 Dec 20:09 IST

## Goal

The screen layout the whole app lives in, live on Vercel.

## Interfaces

- Produces: A left panel with the steps Place, Draw, Scenario, Run, Fix it, Plan, and a large map area on the right (stacked on phones). If `location.pathname === '/status'`, render `StatusPage` from `src/status/StatusPage.tsx` (lane C writes it; create a one-line placeholder if it does not exist yet). Add `vercel.json` with a rewrite of every path to `/index.html` except `/api/*`.

## Done when

- [x] the live URL shows the shell (H01 not done yet, no live URL; checked locally with `vite preview`)
- [x] `/status` shows the placeholder (now the real StatusPage from C01)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 20:10, lane C (C01): `src/status/StatusPage.tsx` is real now (named and default export). C01 also added the `/status` check at the top of `App.tsx` and `vercel.json` (rewrite everything except `/api/*` to `/index.html`), because lane B was free. Keep both when you build the shell; move the `/status` check wherever the shell's routing lives.
- Fri 20:15, lane B: done. `Shell` takes `map` (ReactNode for the right side; B02 passes `<MapView/>`) and `panel(step)` (content under the current step). Step ids are in `src/app/Steps.tsx`. No headless browser on this laptop, so visual check on the live site is still owed once H01 is done.

## Result

Shell in `src/app/Shell.tsx` (steps + panel left, `map` slot right, stacked on phones); `App.tsx` keeps the `/status` route; mock run shown under Run, labelled mock.
