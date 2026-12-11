# B02 Map and place search

- Lane: B (app)
- Depends on: B01
- Files: src/app/MapView.tsx, src/app/PlaceSearch.tsx
- Owner: Riya (lane B agent)
- Taken over by Shrey (lane B agent, Windows laptop) at 20:46 IST: Riya offline, nothing unpushed
- Started: Fri 11 Dec 20:10 IST

## Goal

Show the real map and jump to the venue.

## Interfaces

- Consumes: `toLatLng`, `toLocal` from `src/shared/geo.ts`
- Produces: MapLibre GL (`maplibre-gl`, already installed) with style `https://tiles.openfreemap.org/styles/liberty` and the OpenStreetMap attribution. Search box using Nominatim (`https://nominatim.openstreetmap.org/search?format=json&q=...`, at most 1 request per second, debounced). Choosing a place sets `layout.origin` and draws the 300 x 300 m walk area box. Export `useMap()` or pass the map instance down, so B03 and B05 can draw on it.

## Done when

- [ ] searching "Kashi Vishwanath Temple" flies the map there and draws the box
- [ ] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result
