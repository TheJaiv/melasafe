# A42 Open ground gets its real size

- Lane: A (with B for the screen)
- Depends on: nothing
- Files: src/app/simple/, src/sim/osm.ts
- Wanted on live by: Thu 17 Dec, 6 PM IST (drop if A40 is not done by noon Thu)
- Priority: see the semi-final order in DECISIONS.md
- Owner: Aditya's Mac (lane A agent)
- Started: Thu 17 Dec 09:04 IST

"It is open ground" turns any place into a 20 × 20 m square. Ramlila Maidan with 20,000 people "holds 5,900"; Gandhi Maidan, Patna gets the same square. Use the OSM area (park, pitch, ground, square) under the tap as the walk area; if there is none, offer sizes (20, 50, 100, 200 m) and let the user drag the corners. Keep the 300 × 300 m limit and say so if the ground is bigger.

## Done when

- [ ] Ramlila Maidan and Gandhi Maidan get their own outline
- [x] a tap with no OSM area offers the sizes
- [x] checked on the live site (not only the dev server), at 390 and 1366 px; no console errors

## Handoff

Thu 17 Dec. Built in the quick check (`src/app/simple/openGround.ts`): "It is open ground" uses the map's lawn or pitch under the place, cut to 30 m inside the box, else offers 20, 50, 100 and 200 m. A way in cannot be on the ground. No corner dragging.

- Gandhi Maidan gets the map's outline (checked on the dev server: about 49,900 m², the box cuts it).
- **Ramlila Maidan (Delhi) does not:** the map tiles hold no ground polygon there, so it gets the sizes. The first box stays open for that reason.
- A ground that the map splits at a tile edge gives only the piece under the tap.
- Open: the live-site check at 390 and 1366 px.
- A 200 m ground: run 4 s, safe number 16,000 to 17,700 found in 33 s on one core (Node).

## Result

Live Thu 17 Dec 13:28: Gandhi Maidan gets the map's outline (about 50,700 m²) at 390 and 1366. Only the first box is open: Ramlila Maidan has no ground polygon in the map tiles, so it offers sizes. Waits on Aditya to accept that.
