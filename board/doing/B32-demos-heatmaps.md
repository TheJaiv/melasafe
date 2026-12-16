# B32 Heatmaps on /demos cards and when a demo opens (semi-finals)

- Lane: B (app). **Parked for the semi-finals (16–17 Dec), not before the Sat 12 Dec freeze.**
- Depends on: B31
- Files: src/demos/, src/app/simple/CrowdMap.tsx, maybe scripts/ to precompute
- Owner: Aditya (lane B): commits 9ecc2ce and 8eefa05 on main. Moved to doing by the coordinator when the board came back; Aditya, close it or say what is left.
- Started: Wed 16 Dec, 10:50

## Goal

Asked for by Aditya: show the crowd heatmap (like /validation and the last screen of /check) on each /demos card and on the demo view as soon as it opens, so nobody has to run a simulation to see it.

## Notes

`CrowdMap.tsx` draws from the frames of a run. The /demos page has no run, so the pictures need precomputing (as the back-test maps are) or a small saved summary per demo.

## Done when

- [ ] each /demos card shows where its crowd packs, without running anything
- [ ] an opened demo shows the same picture before any click
- [ ] the pictures match what a run of that demo gives (say how that is kept true)
