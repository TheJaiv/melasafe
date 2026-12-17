# D09 The visitor page: when to come, how to get there, where to go if lost

- Lane: D (new folder src/visitor/, so it does not collide with lane B)
- Depends on: A43 (build against a hand-made sample payload until it lands); B44 and B47 for read aloud and Hindi
- Files: src/visitor/ (new), src/app/flow.ts (the /go route), src/App.tsx (one line)
- Wanted on live by: Thu 17 Dec, 4 PM IST (the feature freeze)
- Design: docs/superpowers/specs/2026-12-16-visitor-page-design.md (read it first; it decides the scope)
- Owner: Shrey (lane B session, Windows; taken from lane D at Shrey's request)
- Started: Wed 16 Dec 21:40

Build the page drawn in the design: event title and date, a language switch, Read aloud, **When to come** (the 10-minute bar, the busy window, quieter times, and "Right now (expected)" only on the event day), **Getting there** (by foot from parking, by car, by auto or drop-off, each with a Directions link out to the phone's maps app; the cars-that-will-not-fit line with "Invite on WhatsApp" that shares a plain text like "I'm going to <event> on <date>. Shall we share an auto? We leave at <time>."), the **map** (event spot, ways in, parking, drop-off, volunteer posts, exits; "Show where I am" with the nearest way in or exit), and **If you are lost** (meeting point, helpline, what volunteers wear).

Rules from the design:
- It opens instantly: no simulation on the phone. The text shows first; the map loads after it.
- Every time-based line says "expected"; the footer says "A forecast from the organiser's plan, not live."
- Location only after a tap, never sent anywhere. If refused, the rest works.
- The team's look: neutral, left-aligned, no colour blocks. Big tap targets; readable on a cheap phone in sunlight.
- A broken or old link shows a plain "This link does not open. Ask the organiser for a new one." with no crash.

## Done when

- [x] /go#v=... for the Pushkar demo opens in under 2 s on a phone-sized window with slow 4G throttling (Chrome devtools) and shows all four sections
- [ ] Hindi and English both complete (after B47); Read aloud works on desktop Chrome
- [x] "Show where I am" works with a faked location (devtools Sensors) and the page works when it is refused
- [x] a test for each section's text from a sample payload
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors

## Handoff

- Done: src/visitor/VisitorPage.tsx (the page), visitorLines.ts (Right now, the share-an-auto invite, nearest way out, the date), VisitorMap.tsx (MapLibre, loaded after the text), visitor.css (imported in main.tsx above phone.css). Route /go in src/app/flow.ts and src/Pages.tsx. The words come from B52's src/app/visitorText.ts, so the poster, the WhatsApp text and this page say the same thing.
- Sections: heading with English / हिंदी, dark switch and Read aloud (B44's reader, whole page); When to come (10-minute bar in the density colours, busy window, calmer times, "Right now (expected)" only on the event day inside the plan's hours); Getting there (Directions to the phone's maps app for each way in, parking and drop-off; "Invite friends to share an auto on WhatsApp" when cars will not fit); Map (spot outline, ways in, parking, drop-off, posts, the meeting point; Show where I am gives the nearest way in or out, location never sent); If you are lost (meeting point with Directions, helpline as a Call button, what volunteers wear). Broken link: "This link does not open. Ask the organiser for a new one." in both languages.
- Checked on the production build (vite build + preview) in headless Edge: four sections in 1.8 s at 390 px with slow 4G and 4x slower CPU; only the page's 4 kB, speak and geo load before the map (no simulator); faked location gives "Nearest way out: Main steps (north), 5 m"; refused location keeps the page working; Hindi, light and dark; broken link; no console errors.
- Gotcha: the map needs setWorkerUrl (as MapView does) or it stays grey. In the dev server the map is sometimes grey from StrictMode's double mount; the production build is fine.
- Tests: src/visitor/visitorLines.test.ts (one per section).
- Not done: Read aloud is there but not yet heard by a person; Hindi read aloud needs a Hindi voice on the phone (the button says so otherwise).
- Next: on live, 390 and 1366, light and dark; scan the Pushkar poster (B52) on a phone; hear Read aloud.

## Result

Live Thu 17 Dec 13:33: all sections in English and Hindi at 390 and 1366, light and dark; a broken link shows the plain message. One failed map-font request is fixed on main (1cb9af9), recheck once live. Left for a person: hear Read aloud.
