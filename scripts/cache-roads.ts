// Saves the real roads around a venue, so the demo never waits on Overpass.
// Run: node scripts/cache-roads.ts <lat> <lng> [radiusM] [outFile]
// Example: node scripts/cache-roads.ts 25.3176 82.9739

import { writeFileSync } from 'node:fs'
import { fetchRoads } from '../src/sim/osm.ts'

const [lat, lng, radiusM = '1500', outFile = 'public/venues/example.roads.json'] = process.argv.slice(2)
const center = { lat: Number(lat), lng: Number(lng) }
if (!lat || !lng || Number.isNaN(center.lat + center.lng + Number(radiusM))) {
  console.error('Usage: node scripts/cache-roads.ts <lat> <lng> [radiusM] [outFile]')
  process.exit(1)
}

const roads = await fetchRoads(center, Number(radiusM))
if (roads.segments.length === 0) throw new Error('No roads found there, so nothing was saved')
writeFileSync(outFile, JSON.stringify(roads))
console.log(`Saved ${roads.segments.length} road segments to ${outFile}`)
