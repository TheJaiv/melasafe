import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Layout, SimResult } from '../shared/types'
import { compareView } from './compareView'
import { addLayers, LAYOUT_SRC } from './editor/EditorLayer'
import { layoutToFeatures } from './editor/editorModel'
import { lngLatBox, MapView, useMap } from './MapView'
import { endOf, PlaybackCanvas, usePlaybackClock } from './PlaybackLayer'
import { withoutBuildings } from './tileBuildings'

type SetData = { setData(d: unknown): void }

/** Shows a layout on the map, read only, with one element outlined (the one the fix changes). */
export function LayoutLayer({ layout, highlightId }: { layout: Layout; highlightId?: string }) {
  const map = useMap()
  useEffect(() => {
    if (!map) return
    if (!map.getSource(LAYOUT_SRC)) addLayers(map)
    ;(map.getSource(LAYOUT_SRC) as unknown as SetData | undefined)?.setData(layoutToFeatures(layout, highlightId ?? null))
  }, [map, layout, highlightId])
  return null
}

function Register({ onMap }: { onMap: (map: MapLibreMap | null) => void }) {
  const map = useMap()
  useEffect(() => {
    onMap(map)
    return () => onMap(null)
  }, [map, onMap])
  return null
}

export type Side = {
  label: string
  layout: Layout
  result: SimResult
  highlightId?: string
}

/** Before and after side by side (stacked on phones): synced cameras, one clock, each playing its run.
 * Both open on the crush, shortly before its worst moment (B49). */
export function Compare({ before, after, plain, startClock }: { before: Side; after: Side; plain: boolean; startClock?: string }) {
  const end = Math.max(endOf(before.result), endOf(after.result))
  // A fix found on the simulation layout carries the map's buildings: drawn, the two maps would look like two different places.
  const afterLayout = useMemo(() => withoutBuildings(after.layout), [after.layout])
  const view = useMemo(() => compareView(before, after), [before.layout, before.result, after.layout, after.result])
  const { t, timeline } = usePlaybackClock(end, after.result, { startClock, startAt: view.startSec, startSpeed: 1 })
  const [maps, setMaps] = useState<[MapLibreMap | null, MapLibreMap | null]>([null, null])
  const onMap = useRef([(m: MapLibreMap | null) => setMaps((p) => [m, p[1]]), (m: MapLibreMap | null) => setMaps((p) => [p[0], m])]).current

  // Moving either map moves the other to the same view.
  useEffect(() => {
    const [a, b] = maps
    if (!a || !b) return
    let syncing = false
    const follow = (from: MapLibreMap, to: MapLibreMap) => () => {
      if (syncing) return
      syncing = true
      to.jumpTo({
        center: from.getCenter(),
        zoom: from.getZoom(),
        bearing: from.getBearing(),
        pitch: from.getPitch(),
      })
      syncing = false
    }
    const ab = follow(a, b)
    const ba = follow(b, a)
    a.on('move', ab)
    b.on('move', ba)
    ab()
    return () => {
      a.off('move', ab)
      b.off('move', ba)
    }
  }, [maps])

  useEffect(() => {
    if (maps[0] && maps[1]) maps[0].fitBounds(lngLatBox(view.box, before.layout.origin), { padding: 8, maxZoom: 20, animate: false })
  }, [maps, view])

  return (
    <div className="compare">
      {[before, { ...after, layout: afterLayout }].map((side, i) => (
        <section key={i} className="compare-pane" aria-label={side.label}>
          <MapView origin={side.layout.origin} walkArea={side.layout.walkArea} plain={plain}>
            <Register onMap={onMap[i]} />
            <LayoutLayer layout={side.layout} highlightId={side.highlightId} />
            <PlaybackCanvas result={side.result} layout={side.layout} t={t} />
          </MapView>
          <p className="compare-label small">{side.label}</p>
        </section>
      ))}
      {timeline}
    </div>
  )
}
