import type { FeatureCollection } from 'geojson'
import type { MapLayerMouseEvent, MapLayerTouchEvent, Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import { toLocal } from '../../shared/geo'
import type { GateRole, Vec2 } from '../../shared/types'
import { useMap } from '../MapView'
import { draftToFeatures, GATE_STYLE, hitRoad, hitTest, layoutToFeatures } from './editorModel'
import type { Editor } from './useEditor'

export const LAYOUT_SRC = 'layout'
const DRAFT_SRC = 'layout-draft'
const TAP_PX = 14 // how close a tap must be to pick an element

type SetData = { setData(d: unknown): void }

export function addLayers(map: MapLibreMap) {
  const empty: FeatureCollection = { type: 'FeatureCollection', features: [] }
  map.addSource(LAYOUT_SRC, { type: 'geojson', data: empty })
  map.addSource(DRAFT_SRC, { type: 'geojson', data: empty })
  const isPoly = ['==', ['geometry-type'], 'Polygon'] as const
  map.addLayer({
    id: 'layout-fill',
    type: 'fill',
    source: LAYOUT_SRC,
    filter: isPoly as never,
    paint: {
      'fill-color': ['match', ['get', 'kind'], 'stall', '#7d7d75', 'parking', '#b9b9b0', 'target', '#ffffff', '#cccccc'],
      'fill-opacity': ['match', ['get', 'kind'], 'target', 0.6, 0.55],
    },
  })
  map.addLayer({
    id: 'layout-line',
    type: 'line',
    source: LAYOUT_SRC,
    filter: ['all', ['!=', ['geometry-type'], 'Point'], ['!=', ['get', 'kind'], 'gate']] as never,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['match', ['get', 'kind'], 'barrier', '#55554f', 'target', '#55554f', 'road', '#a3a39b', '#1a1a1a'],
      'line-width': [
        'case',
        ['get', 'selected'],
        ['match', ['get', 'kind'], 'road', 10, 6],
        ['match', ['get', 'kind'], 'wall', 4, 'barrier', 3, 'road', 7, 1.5],
      ],
    },
  })
  // Gates: one layer per use (entry, exit, both), since a dash pattern cannot depend on the feature.
  for (const role of ['both', 'entry', 'exit'] as GateRole[]) {
    const style = GATE_STYLE[role]
    map.addLayer({
      id: `layout-gate-${role}`,
      type: 'line',
      source: LAYOUT_SRC,
      filter: ['all', ['==', ['get', 'kind'], 'gate'], ['==', ['get', 'role'], role]] as never,
      layout: { 'line-cap': style.dashed ? 'butt' : 'round', 'line-join': 'round' },
      paint: {
        'line-color': style.color,
        'line-width': ['case', ['get', 'selected'], 7, 5],
        ...(style.dashed ? { 'line-dasharray': [1.6, 1] } : {}),
      },
    })
  }
  // Gate names ("Gate 7") on layouts with many gates (B28); only once zoomed in far enough to read them.
  map.addLayer({
    id: 'layout-gate-tag',
    type: 'symbol',
    source: LAYOUT_SRC,
    minzoom: 15,
    filter: ['all', ['==', ['get', 'kind'], 'gate'], ['!=', ['get', 'tag'], '']] as never,
    layout: {
      'text-field': ['get', 'tag'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1],
      'text-anchor': 'top',
    },
    paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  })
  map.addLayer({
    id: 'layout-point',
    type: 'circle',
    source: LAYOUT_SRC,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-radius': ['case', ['get', 'selected'], 9, 7],
      'circle-color': ['match', ['get', 'kind'], 'dropoff', '#55554f', '#1a1a1a'],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 2,
    },
  })
  map.addLayer({
    id: 'layout-selected-outline',
    type: 'line',
    source: LAYOUT_SRC,
    filter: ['all', isPoly, ['get', 'selected']] as never,
    paint: { 'line-color': '#1a1a1a', 'line-width': 3, 'line-dasharray': [1.5, 1] },
  })
  map.addLayer({
    id: 'layout-draft-line',
    type: 'line',
    source: DRAFT_SRC,
    filter: ['==', ['geometry-type'], 'LineString'],
    paint: { 'line-color': '#1a1a1a', 'line-width': 2, 'line-dasharray': [2, 1] },
  })
  map.addLayer({
    id: 'layout-draft-point',
    type: 'circle',
    source: DRAFT_SRC,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: { 'circle-radius': 5, 'circle-color': '#ffffff', 'circle-stroke-color': '#1a1a1a', 'circle-stroke-width': 2 },
  })
}

/** Draws the layout on the map; while `active` (the Draw step), taps add points, select and drag elements. With no tool picked,
 * `onTap` sees a tap first and returns true when it used it (marking an entrance, B37). */
export function EditorLayer({ editor, active, onTap }: { editor: Editor; active: boolean; onTap?: (p: Vec2) => boolean }) {
  const map = useMap()
  const latest = useRef({ editor, active, onTap })
  latest.current = { editor, active, onTap }

  useEffect(() => {
    if (!map) return
    if (!map.getSource(LAYOUT_SRC)) addLayers(map)

    const local = (e: MapLayerMouseEvent | MapLayerTouchEvent): Vec2 =>
      toLocal({ lat: e.lngLat.lat, lng: e.lngLat.lng }, latest.current.editor.layout.origin)
    const tolerance = () => {
      const lat = latest.current.editor.layout.origin.lat
      const metresPerPx = (156543.03 * Math.cos((lat * Math.PI) / 180)) / 2 ** map.getZoom()
      return TAP_PX * metresPerPx
    }
    let drag: { id: string; last: Vec2 } | null = null

    const onClick = (e: MapLayerMouseEvent) => {
      const { editor, active } = latest.current
      if (!active) return
      if (editor.tool) editor.addPoint(local(e))
      else {
        const p = local(e)
        if (latest.current.onTap?.(p)) return
        editor.select(hitTest(p, editor.layout.elements, tolerance()) ?? hitRoad(p, editor.layout, tolerance()))
      }
    }
    const onDblClick = (e: MapLayerMouseEvent) => {
      const { editor, active } = latest.current
      if (!active || !editor.tool) return
      e.preventDefault() // no zoom while drawing
      editor.finish()
    }
    const onDown = (e: MapLayerMouseEvent | MapLayerTouchEvent) => {
      const { editor, active } = latest.current
      if (!active || editor.tool || !editor.selectedId) return
      if ('points' in e && e.points.length > 1) return // pinch zoom
      const p = local(e)
      if (hitTest(p, editor.layout.elements, tolerance()) !== editor.selectedId) return
      e.preventDefault() // stop the map panning so the element moves instead
      drag = { id: editor.selectedId, last: p }
    }
    const onMove = (e: MapLayerMouseEvent | MapLayerTouchEvent) => {
      if (!drag) return
      const p = local(e)
      latest.current.editor.move(drag.id, p.x - drag.last.x, p.y - drag.last.y)
      drag.last = p
    }
    const onUp = () => {
      drag = null
    }

    map.on('click', onClick)
    map.on('dblclick', onDblClick)
    map.on('mousedown', onDown)
    map.on('touchstart', onDown)
    map.on('mousemove', onMove)
    map.on('touchmove', onMove)
    map.on('mouseup', onUp)
    map.on('touchend', onUp)
    map.on('touchcancel', onUp)
    return () => {
      map.off('click', onClick)
      map.off('dblclick', onDblClick)
      map.off('mousedown', onDown)
      map.off('touchstart', onDown)
      map.off('mousemove', onMove)
      map.off('touchmove', onMove)
      map.off('mouseup', onUp)
      map.off('touchend', onUp)
      map.off('touchcancel', onUp)
    }
  }, [map])

  useEffect(() => {
    if (!map) return
    ;(map.getSource(LAYOUT_SRC) as unknown as SetData | undefined)?.setData(layoutToFeatures(editor.layout, editor.selectedId))
  }, [map, editor.layout, editor.selectedId])

  useEffect(() => {
    if (!map) return
    ;(map.getSource(DRAFT_SRC) as unknown as SetData | undefined)?.setData(draftToFeatures(editor.layout, editor.tool, editor.draft))
  }, [map, editor.layout, editor.tool, editor.draft])

  // While drawing, a quick double tap or double-click must not zoom the map.
  useEffect(() => {
    if (!map) return
    const drawing = active && !!editor.tool
    map.getCanvas().style.cursor = drawing ? 'crosshair' : ''
    if (drawing) map.doubleClickZoom.disable()
    else map.doubleClickZoom.enable()
  }, [map, active, editor.tool])

  return null
}
