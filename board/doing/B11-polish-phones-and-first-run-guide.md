# B11 Polish, phones and first-run guide

- Lane: B (app)
- Depends on: B09
- Files: src/app/*, src/index.css
- Owner: Shrey (lane B agent, Windows laptop, helper agent)
- Started: Sat 12 Dec 01:40 IST

## Goal

Make it clear and calm on a laptop and a phone.

## Interfaces

- Produces: Follow the look rules in AGENTS.md. Short first-run hint per step. Check 375 px wide. Keyboard focus visible. Every mock label correct.

## Done when

- [ ] the full flow works on a 375 px wide screen
- [ ] no console errors
- [ ] `npm run check` passes

## Suggestion from Aditya (Fri 11 Dec): more icons and action buttons at each step

Not a requirement, so pick what fits the time. Keep to the look rules in AGENTS.md: no emoji, neutral colours. Use small inline line-icon SVGs (no icon package unless a line is added to DECISIONS.md), always with a text label beside the icon so the meaning does not rely on the icon alone, and a visible focus ring.

- **Every step:** a Back and a Next button at the bottom (Next names the next step, for example "Next: Scenario"), and an icon in each step tab.
- **Place:** "Load the Pushkar demo" (the B07 button) as the main action, "Search a place", "Use my location".
- **Draw:** one icon button per element (gate, wall, barrier, stall, parking, drop-off, entry point, target), plus Undo, Redo, Delete and "Clear all". Show which tool is on.
- **Scenario:** preset buttons (Normal, Rush, Everyone leaves) that fill the numbers, then small plus and minus steppers for walkers and cars.
- **Run:** a clear Run button that turns into Cancel while running, then Play, Pause, Restart and a speed choice (1x, 2x, 4x) under the map.
- **Fix it:** "Find safer layouts", then on each of the 3 results Apply, Compare and Undo, with an icon for the kind of fix (wider gate, new exit, moved drop-off).
- **Plan:** language buttons (English, Hindi and the rest), Copy, Print or Save as PDF, and a Share button.
- **Score card:** keep the five numbers but add a small icon for each (crowd, time in danger, queue, delay, time to clear) next to the band colour.

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
