# A42 Open ground gets its real size

- Lane: A (with B for the screen)
- Depends on: nothing
- Files: src/app/simple/, src/sim/osm.ts
- Wanted on live by: Thu 17 Dec, 6 PM IST (drop if A40 is not done by noon Thu)
- Priority: see the semi-final order in DECISIONS.md
- Owner:
- Started:

"It is open ground" turns any place into a 20 × 20 m square. Ramlila Maidan with 20,000 people "holds 5,900"; Gandhi Maidan, Patna gets the same square. Use the OSM area (park, pitch, ground, square) under the tap as the walk area; if there is none, offer sizes (20, 50, 100, 200 m) and let the user drag the corners. Keep the 300 × 300 m limit and say so if the ground is bigger.

## Done when

- [ ] Ramlila Maidan and Gandhi Maidan get their own outline
- [ ] a tap with no OSM area offers the sizes
- [ ] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors
