import type { LatLng, Vec2 } from './types'

// Flat-earth projection between lat/lng and local metres around `origin`.
// Error stays well under 1 m inside the 3 km box MelaSafe simulates.

const METRES_PER_DEG_LAT = 111_320

export function toLocal(p: LatLng, origin: LatLng): Vec2 {
  const metresPerDegLng = METRES_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180)
  return { x: (p.lng - origin.lng) * metresPerDegLng, y: (p.lat - origin.lat) * METRES_PER_DEG_LAT }
}

export function toLatLng(v: Vec2, origin: LatLng): LatLng {
  const metresPerDegLng = METRES_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180)
  return { lat: origin.lat + v.y / METRES_PER_DEG_LAT, lng: origin.lng + v.x / metresPerDegLng }
}
