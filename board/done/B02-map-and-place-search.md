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

- [x] searching "Kashi Vishwanath Temple" flies the map there and draws the box
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

- Fri 21:00 (Shrey): done. `MapView` (MapLibre + OpenFreeMap liberty, walk area box as a dashed GeoJSON layer, fitBounds on origin change) and `PlaceSearch` (Nominatim) in the Place step. `App.tsx` now keeps `layout` in state (starts as `exampleTemple`); picking a place sets `layout.origin`.
- For B03/B05: render your map layers as children of `<MapView>` and call `useMap()` from `src/app/MapView.tsx`. It returns the map only after its style has loaded (null before), so add sources/layers in an effect that depends on it.
- Gotcha: MapLibre 6 cannot find its worker under Vite, so MapView calls `setWorkerUrl` with `maplibre-gl/dist/maplibre-gl-worker.mjs?url`. Keep that, or tiles stay blank.
- Gotcha: `maplibre-gl.css` forces `position: relative` on the map container, so the container sits inside an absolute `.map` wrapper.
- Gotcha: Nominatim's policy bans search-as-you-type, so search runs on submit (plus a 1 request/second throttle), not debounced while typing. Do not switch it back.
- Gotcha (Windows/macOS): `placeSearch.ts` and `PlaceSearch.tsx` collide on case-insensitive disks, so the helpers are in `mapHelpers.ts`.
- Checked in Chrome (dev) and headless Edge (production build, 390 px phone): search "Kashi Vishwanath Temple", pick the Varanasi result, the map flies there and the 300 m box is drawn. Console warnings about missing sprite icons ("gate", "atm") come from the OpenFreeMap style, not our code.

## Result

Real map with OSM place search; picking a place moves `layout.origin` and the 300 × 300 m walk area box; `useMap()` for later layers.
