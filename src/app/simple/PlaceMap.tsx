import { Marker, type MapMouseEvent } from 'maplibre-gl'
import { useEffect, useRef, type ReactNode } from 'react'
import { toLatLng, toLocal } from '../../shared/geo'
import type { Layout, Vec2 } from '../../shared/types'
import { layoutToFeatures } from '../editor/editorModel'
import { addLayers, LAYOUT_SRC } from '../editor/EditorLayer'
import { SpawnTags } from '../MapLegend'
import { MapView, useMap } from '../MapView'

type SetData = { setData(d: unknown): void }

/** Draws the shapes and reports taps. No drawing tools: the screen decides what a tap means. */
function TapLayer({ layout, onTap }: { layout: Layout; onTap?: (p: Vec2) => void }) {
  const map = useMap()
  const latest = useRef({ layout, onTap })
  latest.current = { layout, onTap }

  useEffect(() => {
    if (!map) return
    if (!map.getSource(LAYOUT_SRC)) addLayers(map)
    const click = (e: MapMouseEvent) =>
      latest.current.onTap?.(toLocal({ lat: e.lngLat.lat, lng: e.lngLat.lng }, latest.current.layout.origin))
    map.on('click', click)
    map.doubleClickZoom.disable() // two quick taps are two taps, not a zoom
    return () => {
      map.off('click', click)
    }
  }, [map])

  useEffect(() => {
    if (map) (map.getSource(LAYOUT_SRC) as unknown as SetData | undefined)?.setData(layoutToFeatures(layout, null))
  }, [map, layout])

  return null
}

/** "People go here" above the marked place (B39), where it hides neither the place nor its edge, and lets taps through. */
function PlaceTag({ layout }: { layout: Layout }) {
  const map = useMap()
  const place = layout.elements.find((e) => e.kind === 'target' && e.points.length > 0)
  const xs = place?.points.map((p) => p.x) ?? [0]
  const top = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.max(...(place?.points.map((p) => p.y) ?? [0])) }
  useEffect(() => {
    if (!map || !place) return
    const el = document.createElement('div')
    el.className = 'spawn-tag place-tag'
    el.textContent = 'People go here'
    const at = toLatLng(top, layout.origin)
    const marker = new Marker({ element: el, anchor: 'bottom', offset: [0, -4] }).setLngLat([at.lng, at.lat]).addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, !place, top.x, top.y, layout.origin])
  return null
}

export function PlaceMap({ layout, onTap, children }: { layout: Layout; onTap?: (p: Vec2) => void; children?: ReactNode }) {
  return (
    <div className="simple-map">
      <MapView origin={layout.origin} walkArea={layout.walkArea}>
        <TapLayer layout={layout} onTap={onTap} />
        <SpawnTags layout={layout} />
        {onTap && <PlaceTag layout={layout} />}
        {children}
      </MapView>
    </div>
  )
}
