# B21 Traffic plan and arrival slots on the plan screen

- Lane: B (app)
- Depends on: A26 for real numbers (start with a fixture labelled "mock"), C15 for the texts
- Files: src/app/TrafficPanel.tsx (new), src/app/TrafficLayer.tsx (new), src/app/SlotsPanel.tsx (new), src/app/EventPlanPanel.tsx, src/app/PrintPack.tsx
- Owner: Shrey (lane B agent, Windows laptop)
- Started: Sat 12 Dec 09:55 IST

## Goal

Show the traffic plan the way police advisories look, with the ambulance time as the headline. Let the organiser send arrival slots to groups of guests.

## Interfaces

- The plan step gets a "Traffic" part:
  - headline: "Ambulance to the venue at 8:10 PM: 14 min now, 4 min with this plan";
  - map: closed roads, one-way arrows, diversion routes, remote parking and shuttle stop, and the emergency route, using the road traffic colours plus dashed lines;
  - before and after: jam length, delay for event cars, delay for other traffic;
  - the advisory text (C15), with Print and Share on WhatsApp like B17.
- When the user picks a stagger-arrivals fix (A19), show its slots: time window, gate, parking, number of people. Add a "Copy message" button per slot (C15's `slotMessages`).
- The print pack gains a "Traffic advisory" page.

## Done when

- [ ] Pushkar shows the traffic plan with real numbers once A26 is done
- [ ] slots appear for a stagger fix and each message copies
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
