import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type LngLatBoundsLike } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Box, LatLng } from '../shared/types'
import { walkAreaFeature } from './mapHelpers'

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
const WALK_SOURCE = 'walk-area'

// MapLibre looks for its worker next to its own file, which Vite moves; point it at the real file.
setWorkerUrl(workerUrl)

const MapContext = createContext<MapLibreMap | null>(null)

/** The MapLibre map, once its style has loaded (null before). For layers drawn by B03, B05 and later. */
export function useMap(): MapLibreMap | null {
  return useContext(MapContext)
}

/** A box in local metres as the corners the map's camera takes. */
export function lngLatBox(walkArea: Box, origin: LatLng): LngLatBoundsLike {
  const ring = walkAreaFeature(origin, walkArea).geometry.coordinates[0]
  const lngs = ring.map((c) => c[0])
  const lats = ring.map((c) => c[1])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ]
}

/** Real map (OpenFreeMap tiles, OpenStreetMap data) with the walk area box. Children can use useMap().
 * `plain` hides the real map (plan view), for made-up venues whose roads would not match the streets under them. */
export function MapView({
  origin,
  walkArea,
  plain = false,
  note = 'Plan view: the real map is hidden.',
  onShowRealMap,
  children,
}: {
  origin: LatLng
  walkArea: Box
  plain?: boolean
  /** Why the real map is hidden, per demo (B23): only Shanti Vihar is made up; back-tests are rebuilt from public reports. */
  note?: string
  onShowRealMap?: () => void
  children?: ReactNode
}) {
  const container = useRef<HTMLDivElement>(null)
  const baseLayers = useRef<string[]>([])
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [failed, setFailed] = useState(false)
  const first = useRef({ origin, walkArea })

  useEffect(() => {
    if (!container.current) return
    let m: MapLibreMap
    try {
      m = new MapLibreMap({
        container: container.current,
        style: STYLE_URL,
        bounds: lngLatBox(first.current.walkArea, first.current.origin),
        fitBoundsOptions: { padding: 40 },
        // Compact credit (an (i) button) so it never covers the playback controls on a phone (B28).
        attributionControl: { compact: true },
      })
    } catch {
      setFailed(true) // no WebGL on this device
      return
    }
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    // MapLibre opens the compact credit at first and folds it only on the first drag; fold it once the map has drawn.
    m.once('idle', () => m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    m.on('load', () => {
      // The style's own layers (streets, buildings, labels), before ours are added. The background stays.
      baseLayers.current = m.getStyle().layers.filter((l) => l.type !== 'background').map((l) => l.id)
      m.addSource(WALK_SOURCE, {
        type: 'geojson',
        data: walkAreaFeature(first.current.origin, first.current.walkArea),
      })
      m.addLayer({ id: 'walk-area-fill', type: 'fill', source: WALK_SOURCE, paint: { 'fill-color': '#1a1a1a', 'fill-opacity': 0.04 } })
      m.addLayer({
        id: 'walk-area-line',
        type: 'line',
        source: WALK_SOURCE,
        paint: { 'line-color': '#1a1a1a', 'line-width': 2, 'line-dasharray': [2, 2] },
      })
      if (import.meta.env.DEV) (window as unknown as { __map?: MapLibreMap }).__map = m // for local browser checks only
      setMap(m)
    })
    return () => {
      setMap(null)
      m.remove()
    }
  }, [])

  // Move the box and the camera whenever the place changes. fitBounds would fly there (flyTo), and a demo
  // far from the last place is hundreds of km away: the flight takes about 10 s and the venue is a dot
  // meanwhile, so plan view looks empty until the map is touched. Jump instead.
  useEffect(() => {
    if (!map) return
    const source = map.getSource(WALK_SOURCE) as unknown as { setData(d: unknown): void } | undefined
    source?.setData(walkAreaFeature(origin, walkArea))
    map.fitBounds(lngLatBox(walkArea, origin), { padding: 40, maxZoom: 18, animate: false })
  }, [map, origin, walkArea])

  // Plan view: hide the real map's layers, keep ours.
  useEffect(() => {
    if (!map) return
    for (const id of baseLayers.current) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', plain ? 'none' : 'visible')
  }, [map, plain])

  return (
    <MapContext.Provider value={map}>
      {/* maplibre-gl.css sets position: relative on the container, so size it inside an absolute wrapper. */}
      <div className="map">
        <div ref={container} style={{ width: '100%', height: '100%' }} />
      </div>
      {failed && <p className="map-empty muted">This device cannot show the map (WebGL is off).</p>}
      {plain && !failed && (
        <p className="map-note small">
          {note}{' '}
          {onShowRealMap && (
            <button type="button" className="link-button" onClick={onShowRealMap}>
              Show the real map
            </button>
          )}
        </p>
      )}
      {children}
    </MapContext.Provider>
  )
}
