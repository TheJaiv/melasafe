# B21 Traffic plan and arrival slots on the plan screen

- Lane: B (app)
- Depends on: A26 for real numbers (start with a fixture labelled "mock"), C15 for the texts
- Files: src/app/TrafficPanel.tsx (new), src/app/TrafficLayer.tsx (new), src/app/SlotsPanel.tsx (new), src/app/EventPlanPanel.tsx, src/app/PrintPack.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 09:55 IST

## Goal

Show the traffic plan the way police advisories look, with the ambulance time as the headline. Let the organiser send arrival slots to groups of guests.

**Changed Sat 09:45 (DECISIONS):** A26 is cut, so the traffic plan would stay a mock. Hide the Traffic view and the print pack's "Traffic advisory" button behind one flag (keep the code). Keep arrival slots. Box 1 below is replaced by the hiding.

## Interfaces

- The plan step gets a "Traffic" part:
  - headline: "Ambulance to the venue at 8:10 PM: 14 min now, 4 min with this plan";
  - map: closed roads, one-way arrows, diversion routes, remote parking and shuttle stop, and the emergency route, using the road traffic colours plus dashed lines;
  - before and after: jam length, delay for event cars, delay for other traffic;
  - the advisory text (C15), with Print and Share on WhatsApp like B17.
- When the user picks a stagger-arrivals fix (A19), show its slots: time window, gate, parking, number of people. Add a "Copy message" button per slot (C15's `slotMessages`).
- The print pack gains a "Traffic advisory" page.

## Done when

- [x] the Traffic view and its print button are hidden behind one flag, and nothing says "Mock traffic plan" (A26 cut 09:45) (`SHOW_TRAFFIC = false` in `src/App.tsx`, code kept; headless Edge on Pushkar and Shanti Vihar: views "Plan | See the crowd | Make it safer", print buttons without "Traffic advisory", no console errors)
- [x] slots appear for a stagger fix and each message copies (Sat 12 Dec: Pushkar, Make it safer finds "Let people in over 4 hours, in steady waves"; Check and compare shows 8 slots 5:00 to 9:00 AM of about 838 people; a real click on Copy message put the slot text on the clipboard and said "Copied.")
- [x] `npm run check` passes (40 files, 350 tests, Sat 12 Dec)

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

Sat 12 Dec, Shrey's agent (commit d7e1005). Built and on main; it waits on A26, A19 and C15 for the two open boxes.

- Plan step has a fourth view, "Traffic" (`src/App.tsx` PLAN_VIEWS). It shows TrafficPanel (headline, before/after table, map key, lists, advisory with Copy / Share on WhatsApp / Print advisory) and TrafficLayer on the map (ambulance route green, closed red dashed, diversion amber dashed, no parking black dotted, one-way arrows, P and Shuttle pins; the map fits the plan and goes back when you leave). The layout map key is hidden in this view.
- Until lane A exports `findTrafficPlanInWorker` from `src/sim`, `useTrafficPlan` uses `mockTrafficPlan` (src/app/trafficPlanFixture.ts) and every screen and printed page says "Mock traffic plan". Once A26 exports it under that name, the real search runs when the Traffic view opens; no app change needed. If A26 picks another name, change the one line in `useTrafficPlan.ts`.
- Headline is honest: with no measured ambulance time it gives the route length and free-road time and says the event-traffic time is not measured yet. Table "With this plan" says "not worked out yet" on the mock.
- Arrival slots: when the checked fix in "Make it safer" has `kind === 'stagger-arrivals'` and carries a `scenario` (A19), SlotsPanel lists the slots (`arrivalSlots` in trafficText.ts) with a Copy message button each. Can't be clicked through until A19 lands; covered by unit tests.
- /api/advise gets `trafficPlan` (real plans only, not the mock) and `slots`; `trafficAdvisory` and `slotMessages` from C15 replace the on-device texts when present.
- Print pack has a "Traffic advisory" button (A4 page, `@page traffic` in traffic.css).
- Checked in headless Edge on the Pushkar demo at 1280 and 375 px: 4 traffic layers on the map, advisory names Brahma Temple Road, Badi Basti, Pushkar Merta Highway, no console errors.
- Next step: when A26 is done, open /plan?demo=pushkar → Traffic, check the numbers and tick box 1. When A19 is done, pick the stagger fix in Make it safer, copy a slot message, tick box 2. Then move to done.

## Result

Arrival slots with Copy message are live for guest-list events (Shanti Vihar, up to 2,000 people); the traffic plan screen is built and hidden behind one flag, since the traffic plan search (A26) was cut.
