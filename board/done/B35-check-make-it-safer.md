# B35 /check: "Make it safer" on the answer

- Lane: B (app). Asked for by Aditya, Sat 18:16, as an exception to the 18:00 freeze.
- Depends on: B26
- Files: src/app/simple/
- Owner: Aditya's session
- Started: Sat 18:20

## Goal

The answer at /check says what is wrong but cannot improve it. Add a "Make it safer" step: search for changes (the Fix it search the Expert view uses), show each in plain words, check the chosen one with a full run, and let the person put it into the answer, the printed plan and the WhatsApp message. Undo goes back. Nothing is called safer unless the full run passes `fixCompare.ts`.

## Done when

- [x] an unsafe answer offers fixes; a chosen one updates the verdict, the actions and the share message
- [x] an answer with no crush risk says so instead of offering a search
- [x] `npm run check` passes (the live check is under Result)

## Result

/check offers changes, checks the chosen one with a full run and puts it into the plan and the messages. not on live yet: 1f01f5a

## Handoff

Code: `src/app/simple/MakeSafer.tsx`, `ideas.ts` (the two changes offered besides Fix it: match the queue to the peak, cap at the safe number), `withChange` in `simple.ts`. Tried on the local dev server: Pushkar example (stagger: crush risk 99 to 0 min) and a searched place with 15,000 people and a 40 a minute queue (Fix it finds nothing there; the cap takes crush risk 133 to 0 min), Undo, phone width. Not tried: print preview. Left: see it on the live site. Print preview not tried.
