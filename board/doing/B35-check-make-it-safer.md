# B35 /check: "Make it safer" on the answer

- Lane: B (app). Asked for by Aditya, Sat 18:16, as an exception to the 18:00 freeze.
- Depends on: B26
- Files: src/app/simple/
- Owner: Aditya's session
- Started: Sat 18:20

## Goal

The answer at /check says what is wrong but cannot improve it. Add a "Make it safer" step: search for changes (the Fix it search the Expert view uses), show each in plain words, check the chosen one with a full run, and let the person put it into the answer, the printed plan and the WhatsApp message. Undo goes back. Nothing is called safer unless the full run passes `fixCompare.ts`.

## Done when

- [ ] an unsafe answer offers fixes; a chosen one updates the verdict, the actions and the share message
- [ ] an answer with no crush risk says so instead of offering a search
- [ ] `npm run check` passes and the live site shows it

## Handoff

Started. B33 is still in doing/ with only its live-check box open (same owner).
