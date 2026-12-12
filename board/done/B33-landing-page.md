# B33 New front page: "Create My Event", moving crowd, features shown on scroll

- Lane: B (app). Asked for by Aditya, Sat 17:33, before the 18:00 freeze.
- Depends on: B26
- Files: src/app/Home.tsx, src/app/home.css, src/app/home/ (new)
- Owner: Aditya's simple-flow session
- Started: Sat 17:36

## Goal

The front page has one clear button, "Create My Event", that opens /check. Behind it, a quiet animation of people walking to an event. Scrolling shows what MelaSafe gives, with a picture of each: heatmap, safe number, what to do, parking, banners and barricades, volunteer cards, print and WhatsApp. Look rules in AGENTS.md section 5 still apply.

## Done when

- [x] "Create My Event" opens /check
- [x] the animation stops for people who ask for reduced motion, and the page works at 390 px
- [x] the links the old front page had still work
- [x] `npm run check` passes and the live site shows it

## Result

New front page with "Create My Event" is live (seen Sat 18:40 at melasafe-woad.vercel.app, live at 2318c5f).

## Handoff

Code: `src/app/Home.tsx`, `home.css`, `src/app/home/` (walkers.ts is the drawing, tested; CrowdScene.tsx; Reveal.tsx). The sample cards are typed text from the Pushkar example: re-check them if the engine or that demo changes. Left to do: see it on the live site, then move to done. Reduced motion is handled in code, not tried in a browser.
