// D09: the visitor page's map: the event spot, ways in, parking, drop-off, volunteer posts and exits, and the phone's own dot when the
// visitor asks for it. Loaded after the text (it is most of the page's download). OpenFreeMap tiles, as in the planner.
import { Map as MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import { visitorLatLng, type VisitorPayload } from '../app/visitorLink'
import type { VisitorLang } from '../app/visitorText'
import type { LatLng, Vec2 } from '../shared/types'

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
// MapLibre looks for its worker next to its own file, which Vite moves; point it at the real file (as MapView does).
setWorkerUrl(workerUrl)

type Kind = 'way' | 'parking' | 'dropoff' | 'post' | 'exit'
const KIND: Record<Kind, { en: string; hi: string; color: string }> = {
  way: { en: 'Way in', hi: 'अंदर का रास्ता', color: '#1a1a1a' },
  exit: { en: 'Way out', hi: 'बाहर का रास्ता', color: '#1a1a1a' },
  parking: { en: 'Parking', hi: 'पार्किंग', color: '#2a5db0' },
  dropoff: { en: 'Drop-off', hi: 'उतरने की जगह', color: '#2a5db0' },
  post: { en: 'Volunteer', hi: 'स्वयंसेवक', color: '#5a5a5a' },
}

export default function VisitorMap({ p, me, lang }: { p: VisitorPayload; me: LatLng | null; lang: VisitorLang }) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [failed, setFailed] = useState(false)
  const ll = (at: Vec2): [number, number] => {
    const { lat, lng } = visitorLatLng(p, at)
    return [lng, lat]
  }

  useEffect(() => {
    if (!box.current) return
    const all: Vec2[] = [...p.spot.flat(), ...p.waysIn.map((w) => w.at), ...p.parking.map((k) => k.at), ...p.dropoffs.map((d) => d.at), ...p.exits.map((e) => e.at)]
    const xs = all.map((v) => v.x)
    const ys = all.map((v) => v.y)
    const pad = 20
    const sw = ll({ x: Math.min(...xs) - pad, y: Math.min(...ys) - pad })
    const ne = ll({ x: Math.max(...xs) + pad, y: Math.max(...ys) + pad })
    let m: MapLibreMap
    try {
      m = new MapLibreMap({
        container: box.current,
        style: STYLE_URL,
        bounds: [sw, ne],
        fitBoundsOptions: { padding: 24 },
        attributionControl: { compact: true },
        cooperativeGestures: true, // one finger scrolls the page; two move the map
      })
    } catch {
      setFailed(true) // no WebGL on this phone: the page works without the map
      return
    }
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    // MapLibre opens the compact credit at first; fold it once the map has drawn, as the planner does.
    m.once('idle', () => m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    m.on('load', () => setMap(m))
    if (import.meta.env.DEV) (window as unknown as { __vmap?: MapLibreMap }).__vmap = m // for local browser checks only
    m.on('error', () => {}) // a missing tile is not a broken page
    return () => {
      setMap(null)
      m.remove()
    }
    // The payload does not change while the page is open.
  }, [])

  // The places, with a name in the chosen language for each kind.
  useEffect(() => {
    if (!map) return
    const point = (kind: Kind, at: Vec2, name: string) => ({
      type: 'Feature' as const,
      properties: { color: KIND[kind].color, label: name.trim() || KIND[kind][lang] },
      geometry: { type: 'Point' as const, coordinates: ll(at) },
    })
    const places = {
      type: 'FeatureCollection' as const,
      // Where labels collide the first one wins: the ways in first, then the meeting point.
      features: [
        ...p.waysIn.map((w) => point('way', w.at, w.name)),
        ...p.exits.map((e) => point('exit', e.at, e.name)),
        ...p.posts.filter((v) => v.id === p.meetAt).map((v) => point('post', v.at, `${v.id} ${lang === 'hi' ? '(यहाँ मिलें)' : '(meet here)'}`)),
        ...p.parking.map((k) => point('parking', k.at, k.name)),
        ...p.dropoffs.map((d) => point('dropoff', d.at, d.name)),
        ...p.posts.filter((v) => v.id !== p.meetAt).map((v) => point('post', v.at, v.id)),
      ],
    }
    const spot = {
      type: 'FeatureCollection' as const,
      features: p.spot.map((o) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [[...o.map(ll), ll(o[0])]] } })),
    }
    const set = (id: string, data: unknown) => {
      const s = map.getSource(id) as unknown as { setData(d: unknown): void } | undefined
      if (s) s.setData(data)
      else map.addSource(id, { type: 'geojson', data: data as never })
    }
    set('vp-spot', spot)
    set('vp-places', places)
    if (!map.getLayer('vp-spot-fill')) {
      map.addLayer({ id: 'vp-spot-fill', type: 'fill', source: 'vp-spot', paint: { 'fill-color': '#1a1a1a', 'fill-opacity': 0.08 } })
      map.addLayer({ id: 'vp-spot-line', type: 'line', source: 'vp-spot', paint: { 'line-color': '#1a1a1a', 'line-width': 2 } })
      map.addLayer({
        id: 'vp-places-dot',
        type: 'circle',
        source: 'vp-places',
        paint: { 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
      })
      map.addLayer({
        id: 'vp-places-label',
        type: 'symbol',
        source: 'vp-places',
        layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 10 },
        paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
      })
    }
  }, [map, lang])

  // The phone's own dot, only after "Show where I am"; it never leaves the phone.
  useEffect(() => {
    if (!map || !me) return
    const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [me.lng, me.lat] } }
    const s = map.getSource('vp-me') as unknown as { setData(d: unknown): void } | undefined
    if (s) s.setData(data)
    else {
      map.addSource('vp-me', { type: 'geojson', data })
      map.addLayer({ id: 'vp-me', type: 'circle', source: 'vp-me', paint: { 'circle-radius': 8, 'circle-color': '#1a73e8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } })
    }
    map.easeTo({ center: [me.lng, me.lat], duration: 0 })
  }, [map, me])

  if (failed) return <p className="muted small">{lang === 'hi' ? 'इस फ़ोन पर नक्शा नहीं खुलता। रास्ता देखें बटन काम करते हैं।' : 'The map does not open on this phone. The Directions buttons still work.'}</p>
  return <div ref={box} className="vp-map-box" role="img" aria-label={lang === 'hi' ? 'कार्यक्रम की जगह का नक्शा' : 'Map of the event'} />
}
