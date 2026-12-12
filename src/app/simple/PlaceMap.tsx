import type { MapMouseEvent } from 'maplibre-gl'
import { useEffect, useRef, type ReactNode } from 'react'
import { toLocal } from '../../shared/geo'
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

export function PlaceMap({ layout, onTap, children }: { layout: Layout; onTap?: (p: Vec2) => void; children?: ReactNode }) {
  return (
    <div className="simple-map">
      <MapView origin={layout.origin} walkArea={layout.walkArea}>
        <TapLayer layout={layout} onTap={onTap} />
        <SpawnTags layout={layout} />
        {children}
      </MapView>
    </div>
  )
}
