import { Marker } from 'maplibre-gl'
import { useEffect } from 'react'
import { toLatLng } from '../shared/geo'
import type { EventPlan, Layout, Vec2 } from '../shared/types'
import { useMap } from './MapView'

const BARRICADE_SRC = 'plan-barricades'
type SetData = { setData(d: unknown): void }

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})

/** Event plan on the map: P1.. parking, S1.. banners (arrow turned the way to go), B1.. barricades, V1.. volunteer posts. */
export function EventPlanLayer({ plan, layout, risk }: { plan: EventPlan; layout: Layout; risk?: { p: Vec2; label: string } }) {
  const map = useMap()

  useEffect(() => {
    if (!map) return
    const ll = (p: Vec2) => {
      const g = toLatLng(p, layout.origin)
      return [g.lng, g.lat] as [number, number]
    }
    const pin = (p: Vec2, cls: string, html: string, title: string) => {
      const el = document.createElement('div')
      el.className = `plan-pin ${cls}`
      el.innerHTML = html
      el.title = title
      return new Marker({ element: el }).setLngLat(ll(p)).addTo(map)
    }
    const markers: Marker[] = []
    plan.parking.forEach((lot, i) => {
      const e = layout.elements.find((x) => x.id === lot.lotId)
      if (e?.points.length)
        markers.push(pin(centre(e.points), 'pin-parking', `P${i + 1}`, `${lot.label}: ${lot.carsParked} of ${lot.capacity} cars`))
    })
    for (const s of plan.signs)
      markers.push(
        pin(
          s.p,
          'pin-sign',
          `<span class="pin-arrow" style="transform: rotate(${s.headingDeg}deg)">↑</span>${s.id}`,
          `${s.id} banner: ${s.label}`,
        ),
      )
    for (const b of plan.barricades) if (b.points.length) markers.push(pin(centre(b.points), 'pin-barricade', b.id, `${b.id}: ${b.reason}`))
    for (const v of plan.posts) markers.push(pin(v.p, 'pin-post', `${v.id}<small>×${v.people}</small>`, `${v.id}: ${v.duty}`))

    // Where pins pile up (often at the crush spot), keep the more important one and hide the rest until the map is
    // zoomed in far enough to separate them. Order: the crush label, volunteers, barricades, parking, banners.
    const rank = ['pin-post', 'pin-barricade', 'pin-parking', 'pin-sign']
    const order = [...markers].sort(
      (m, n) => rank.findIndex((c) => m.getElement().classList.contains(c)) - rank.findIndex((c) => n.getElement().classList.contains(c)),
    )
    const declutter = () => {
      const kept: DOMRect[] = []
      const risk = map.getContainer().querySelector('.risk-pin')
      // The ring and its "Crush risk" label (drawn outside the ring's box) both stay on top.
      if (risk) kept.push(risk.getBoundingClientRect(), ...[...risk.children].map((c) => c.getBoundingClientRect()))
      for (const m of order) {
        const el = m.getElement()
        el.classList.remove('pin-hidden')
        const r = el.getBoundingClientRect()
        const hit = kept.some((k) => r.left < k.right - 2 && r.right > k.left + 2 && r.top < k.bottom - 2 && r.bottom > k.top + 2)
        if (hit) el.classList.add('pin-hidden')
        else kept.push(r)
      }
    }
    const frame = requestAnimationFrame(declutter)
    map.on('idle', declutter)

    // Barricades as thick dashed lines.
    const data = {
      type: 'FeatureCollection',
      features: plan.barricades
        .filter((b) => b.points.length > 1)
        .map((b) => ({ type: 'Feature', properties: { id: b.id }, geometry: { type: 'LineString', coordinates: b.points.map(ll) } })),
    }
    const src = map.getSource(BARRICADE_SRC) as unknown as SetData | undefined
    if (src) src.setData(data)
    else {
      map.addSource(BARRICADE_SRC, { type: 'geojson', data: data as never })
      map.addLayer({
        id: 'plan-barricade-line',
        type: 'line',
        source: BARRICADE_SRC,
        layout: { 'line-cap': 'butt' },
        paint: { 'line-color': '#1a1a1a', 'line-width': 6, 'line-dasharray': [1, 0.6] },
      })
    }
    return () => {
      cancelAnimationFrame(frame)
      map.off('idle', declutter)
      markers.forEach((m) => m.remove())
      ;(map.getSource(BARRICADE_SRC) as unknown as SetData | undefined)?.setData({ type: 'FeatureCollection', features: [] })
    }
  }, [map, plan, layout])

  // The spot the verdict is about, ringed and named in words (not by colour alone).
  useEffect(() => {
    if (!map || !risk) return
    const el = document.createElement('div')
    el.className = 'risk-pin'
    const text = document.createElement('span')
    text.textContent = risk.label
    el.append(text)
    const g = toLatLng(risk.p, layout.origin)
    const marker = new Marker({ element: el }).setLngLat([g.lng, g.lat]).addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, risk?.p.x, risk?.p.y, risk?.label, layout.origin])

  return null
}

/** Moves the map to a point when `to` changes (list items on the plan screen). */
export function MapFocus({ to, layout }: { to: { p: Vec2; n: number } | null; layout: Layout }) {
  const map = useMap()
  useEffect(() => {
    if (!map || !to) return
    const g = toLatLng(to.p, layout.origin)
    map.flyTo({ center: [g.lng, g.lat], zoom: Math.max(map.getZoom(), 18), duration: 600 })
  }, [map, to, layout.origin])
  return null
}
