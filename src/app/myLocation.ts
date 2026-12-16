// "Use my location" for someone standing at the ground (pure parts, tested).

/** A worse fix than this is another street, or another town when the phone shares only a rough location: the map would open there. */
export const MAX_ERROR_M = 300

/** The area around a spot, by name. Three decimals (about 100 m) are enough for that, so the exact position never leaves the phone here. */
export function areaUrl(lat: number, lng: number): string {
  return `https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ format: 'jsonv2', zoom: '14', lat: lat.toFixed(3), lon: lng.toFixed(3) })}`
}

/** The plan's name goes on the papers, so it is the area's, never a guess at the building. */
export function areaName(data: unknown): string {
  const name = (data as { display_name?: unknown } | null)?.display_name
  return typeof name === 'string' && name.trim() ? name : 'Your place'
}

/** What to say when the phone gives no position (the code of a GeolocationPositionError). */
export function locationProblem(code: number): string {
  if (code === 1) return 'Location is off for this site. Allow it in the browser’s settings, or search by name.'
  return 'Your phone could not find where you are. Try again in the open, or search by name.'
}

export const ROUGH = 'Your phone gave only a rough location. Turn on precise location, or search by name.'
