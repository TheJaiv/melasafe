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

- [ ] /go#v=... for the Pushkar demo opens in under 2 s on a phone-sized window with slow 4G throttling (Chrome devtools) and shows all four sections
- [ ] Hindi and English both complete (after B47); Read aloud works on desktop Chrome
- [ ] "Show where I am" works with a faked location (devtools Sensors) and the page works when it is refused
- [ ] a test for each section's text from a sample payload
- [ ] checked on the live site at 390 and 1366 px, light and dark; no console errors
