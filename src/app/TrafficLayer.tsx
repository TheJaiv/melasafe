import { Marker } from 'maplibre-gl'
import { useEffect } from 'react'
import { toLatLng } from '../shared/geo'
import type { Layout, TrafficPlan, Vec2 } from '../shared/types'
import { useMap } from './MapView'
import { roadLoadColor } from './playback'

const SRC = 'traffic-plan'
type SetData = { setData(d: unknown): void }

/** Line styles, with the road traffic colours only: green for the ambulance route, red for closed, amber for diversions. */
export const TRAFFIC_STYLE = {
  emergency: { color: roadLoadColor(0), width: 7, dash: null },
  closed: { color: roadLoadColor(1), width: 6, dash: [1.2, 0.8] },
  diversion: { color: roadLoadColor(0.6), width: 5, dash: [2, 1] },
  noParking: { color: '#1a1a1a', width: 2, dash: [0.5, 1.5] },
} as const
type Role = keyof typeof TRAFFIC_STYLE

/** The traffic plan on the map: ambulance route, roads closed to vehicles, diversions, no-parking stretches,
 * one-way arrows, remote parking and the shuttle stop. */
export function TrafficLayer({ plan, layout }: { plan: TrafficPlan; layout: Layout }) {
  const map = useMap()

  useEffect(() => {
    if (!map) return
    const roads = layout.roads
    const ll = (p: Vec2) => {
      const g = toLatLng(p, layout.origin)
      return [g.lng, g.lat] as [number, number]
    }
    const line = (id: string, role: Role) => {
      const s = roads.segments.find((x) => x.id === id)
      return s ? { type: 'Feature', properties: { role }, geometry: { type: 'LineString', coordinates: s.points.map(ll) } } : null
    }
    const features = [
      ...plan.noParking.map((id) => line(id, 'noParking')),
      ...plan.diversions.flatMap((d) => d.via.map((id) => line(id, 'diversion'))),
      ...plan.emergencyRoute.map((id) => line(id, 'emergency')),
      ...plan.closedSegments.map((id) => line(id, 'closed')),
    ].filter(Boolean)
    const data = { type: 'FeatureCollection', features }
    const src = map.getSource(SRC) as unknown as SetData | undefined
    if (src) src.setData(data)
    else {
      map.addSource(SRC, { type: 'geojson', data: data as never })
      for (const role of Object.keys(TRAFFIC_STYLE) as Role[]) {
        const st = TRAFFIC_STYLE[role]
        map.addLayer({
          id: `traffic-${role}`,
          type: 'line',
          source: SRC,
          filter: ['==', ['get', 'role'], role],
          layout: { 'line-cap': 'butt', 'line-join': 'round' },
          paint: { 'line-color': st.color, 'line-width': st.width, 'line-opacity': 0.9, ...(st.dash ? { 'line-dasharray': [...st.dash] } : {}) },
        })
      }
    }

    // Show the whole plan (the ambulance route starts far outside the box), and put the camera back after.
    const before = { center: map.getCenter(), zoom: map.getZoom() }
    const coords = (features as { geometry: { coordinates: [number, number][] } }[]).flatMap((f) => f.geometry.coordinates)
    if (coords.length) {
      const lngs = coords.map((c) => c[0])
      const lats = coords.map((c) => c[1])
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 60, maxZoom: 17, animate: false },
      )
    }

    const markers: Marker[] = []
    const pin = (p: Vec2, cls: string, html: string, title: string) => {
      const el = document.createElement('div')
      el.className = `plan-pin ${cls}`
      el.innerHTML = html
      el.title = title
      markers.push(new Marker({ element: el }).setLngLat(ll(p)).addTo(map))
    }
    for (const w of plan.oneWay) {
      const s = roads.segments.find((x) => x.id === w.segmentId)
      if (!s || s.points.length < 2) continue
      const pts = w.fromNodeId === s.from ? s.points : [...s.points].reverse()
      const mid = Math.floor((pts.length - 1) / 2)
      const a = pts[mid]
      const b = pts[mid + 1]
      const heading = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI
      pin({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 'pin-sign', `<span class="pin-arrow" style="transform: rotate(${heading}deg)">↑</span>`, 'One way')
    }
    const rp = plan.remoteParking
    if (rp) {
      const node = roads.nodes.find((x) => x.id === rp.nodeId)
      if (node) pin(node.p, 'pin-parking', 'P', `${rp.label}, shuttle every ${rp.shuttleEveryMin} min`)
      pin(rp.shuttleStop, 'pin-post', 'Shuttle', `Shuttle stop, every ${rp.shuttleEveryMin} min`)
    }
    return () => {
      map.jumpTo(before)
      markers.forEach((m) => m.remove())
      ;(map.getSource(SRC) as unknown as SetData | undefined)?.setData({ type: 'FeatureCollection', features: [] })
    }
  }, [map, plan, layout])

  return null
}
