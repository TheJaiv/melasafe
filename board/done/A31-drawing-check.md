# A31 Warn about drawing mistakes

- Lane: A (simulation), with a small lane B part
- Depends on: none
- Files: src/sim/drawingCheck.ts (new) and test; lane B: src/app/DrawingWarnings.tsx (new), two lines in src/App.tsx
- Owner: Aditya (lane A agent, MacBook), asked for by Aditya
- Started: Sat 15:55 IST

## Goal

A traced venue (ISKCON, Bengaluru) had a 3.6 m hole beside its gate and a target sticking out past a wall. About 70% of simulated people used the hole, and nothing said so.

## Done when

- [x] test: hole beside a gate, target across a wall, sources outside the box; demo venues are silent
- [x] the warnings show on "Your place" and "Your plan"
- [x] `npm run check` passes

## Result

`checkDrawing(layout)` lists openings of 1.5 to 5 m between wall and gate ends (at most 3 lines; none if over 20, which is a traced outline like the Chinnaswamy back-test), a target crossing a wall, and sources or drop-offs outside the box. Still open (lane B): importing or searching a new place keeps the previous event's numbers and name.
