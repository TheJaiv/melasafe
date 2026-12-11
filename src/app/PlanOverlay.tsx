import type { ImageSource, MapMouseEvent, MapTouchEvent } from 'maplibre-gl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toLatLng, toLocal } from '../shared/geo'
import type { LatLng, Layout } from '../shared/types'
import type { Editor } from './editor/useEditor'
import { useMap } from './MapView'
import { insideCorners, overlayCorners, placeReadPlan } from './overlay'
import './planOverlay.css'
import { photoToDataUrl, SKETCH_URL } from './sketch'

// A plan image (photo, printout or map screenshot) laid on the map so the organiser can line it up with the
// streets, trace over it, or have the AI read it (B14). The image lives in memory only: never saved or uploaded
// unless "Read this plan" is pressed.

const SRC = 'plan-overlay'
const LAYER = 'plan-overlay'
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']
export const PRIVACY_LINE = "Your image stays in this browser. 'Read this plan' sends it to our AI (Adaption) to read."
export const AI_NOTE = 'AI-read: check every item'

type Status = { kind: 'idle' } | { kind: 'loading' } | { kind: 'reading' } | { kind: 'error'; message: string }

type OverlayState = {
  image: { id: number; url: string; aspect: number } | null
  /** Where the middle of the image is. Kept as lat/lng so the image stays put if the layout's origin changes. */
  center: LatLng
  widthM: number
  rotationDeg: number
  opacity: number
  moveMode: boolean
  status: Status
  /** Set by "Read this plan": the layout after (and before) the AI's shapes went in. */
  read: { before: Layout; after: Layout; summary: string } | null
}

const INITIAL: OverlayState = {
  image: null,
  center: { lat: 0, lng: 0 },
  widthM: 100,
  rotationDeg: 0,
  opacity: 0.6,
  moveMode: false,
  status: { kind: 'idle' },
  read: null,
}

let nextImageId = 1

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

async function aspectOf(url: string): Promise<number> {
  const img = new Image()
  img.src = url
  await img.decode()
  return img.naturalWidth / img.naturalHeight
}

function summarize(layout: Layout, before: Layout): string {
  const counts = new Map<string, number>()
  const had = new Set(before.elements.map((e) => e.id))
  for (const e of layout.elements) if (!had.has(e.id)) counts.set(e.kind, (counts.get(e.kind) ?? 0) + 1)
  const roads = layout.roads.segments.filter((s) => s.id.startsWith('drawn-road-')).length - before.roads.segments.filter((s) => s.id.startsWith('drawn-road-')).length
  const parts = [...counts].map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
  if (roads > 0) parts.push(`${roads} road${roads === 1 ? '' : 's'}`)
  return parts.join(', ')
}

/** All the overlay's state and actions. Call once in the page; give the result to the layer and the panel. */
export function usePlanOverlay(editor: Editor) {
  const [state, setState] = useState<OverlayState>(INITIAL)
  const stateRef = useRef(state)
  stateRef.current = state
  const editorRef = useRef(editor)
  editorRef.current = editor
  const reading = useRef<AbortController | null>(null)

  const patch = useCallback((p: Partial<OverlayState>) => setState((s) => ({ ...s, ...p })), [])

  // Picking a drawing tool ends "Move image", so a tap never both moves the image and adds a point.
  useEffect(() => {
    if (editor.tool && stateRef.current.moveMode) patch({ moveMode: false })
  }, [editor.tool, patch])

  // While moving the image nothing stays selected: a tap on a shape selects it, and the editor would then
  // drag that shape along with the image.
  const { moveMode } = state
  const { selectedId, select } = editor
  useEffect(() => {
    if (moveMode && selectedId) select(null)
  }, [moveMode, selectedId, select])

  const load = useCallback(
    async (file: File) => {
      if (!ACCEPTED.includes(file.type)) {
        patch({ status: { kind: 'error', message: 'Use a PNG, JPEG or WebP image.' } })
        return
      }
      patch({ status: { kind: 'loading' } })
      try {
        const url = await photoToDataUrl(file) // at most 1600 px: the same picture is drawn and sent to the AI
        const aspect = await aspectOf(url)
        setState((s) => {
          const layout = editorRef.current.layout
          const first = !s.image
          return {
            ...s,
            image: { id: nextImageId++, url, aspect },
            center: first ? layout.origin : s.center,
            widthM: first ? clamp(Math.round((layout.walkArea.max.x - layout.walkArea.min.x) / 10) * 10, 20, 2000) : s.widthM,
            rotationDeg: first ? 0 : s.rotationDeg,
            read: null,
            status: { kind: 'idle' },
          }
        })
      } catch {
        patch({ status: { kind: 'error', message: 'This image could not be opened. Try a PNG, JPEG or WebP file.' } })
      }
    },
    [patch],
  )

  const remove = useCallback(() => {
    reading.current?.abort()
    setState(INITIAL)
  }, [])

  const shiftBy = useCallback((dLat: number, dLng: number) => {
    setState((s) => ({ ...s, center: { lat: s.center.lat + dLat, lng: s.center.lng + dLng } }))
  }, [])

  /** Move the image by metres on the ground: east and north are positive. */
  const nudge = useCallback((dxM: number, dyM: number) => {
    setState((s) => ({ ...s, center: toLatLng({ x: dxM, y: dyM }, s.center) }))
  }, [])

  const toggleMove = useCallback(() => {
    if (!stateRef.current.moveMode) editorRef.current.setTool(null)
    setState((s) => ({ ...s, moveMode: !s.moveMode }))
  }, [])

  const read = useCallback(async () => {
    const s = stateRef.current
    if (!s.image || s.status.kind === 'reading') return
    const imageId = s.image.id
    patch({ status: { kind: 'reading' }, read: null })
    const ctrl = new AbortController()
    reading.current = ctrl
    const timer = setTimeout(() => ctrl.abort(), 60_000)
    try {
      const res = await fetch(SKETCH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: s.image.url, widthM: s.widthM }),
        signal: ctrl.signal,
      })
      const data: unknown = await res.json().catch(() => null)
      if (!res.ok) {
        const msg = (data as { error?: string } | null)?.error
        throw new Error(msg || `The plan reader answered ${res.status}.`)
      }
      // Use where the image is now, not where it was when the button was pressed, and the layout as it is now.
      const now = stateRef.current
      if (!now.image || now.image.id !== imageId) return // removed or replaced meanwhile
      const ed = editorRef.current
      const placed = placeReadPlan(ed.layout, data, toLocal(now.center, ed.layout.origin), now.rotationDeg)
      if (!placed.added && !placed.roads) {
        throw new Error('No gates, walls or stalls were found. Try a clearer image, or trace the plan by hand.')
      }
      ed.replaceLayout(placed.layout)
      setState((st) => ({
        ...st,
        status: { kind: 'idle' },
        read: { before: ed.layout, after: placed.layout, summary: summarize(placed.layout, ed.layout) },
      }))
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError'
      if (aborted && !stateRef.current.image) return // Remove was pressed
      patch({
        status: {
          kind: 'error',
          message: aborted ? 'Reading the plan took too long. Try again, or trace it by hand.' : e instanceof Error ? e.message : String(e),
        },
      })
    } finally {
      clearTimeout(timer)
    }
  }, [patch])

  const undoRead = useCallback(() => {
    const r = stateRef.current.read
    if (r && editorRef.current.layout === r.after) editorRef.current.replaceLayout(r.before)
    patch({ read: null })
  }, [patch])

  return { state, patch, load, remove, shiftBy, nudge, toggleMove, read, undoRead }
}

export type PlanOverlay = ReturnType<typeof usePlanOverlay>

// ---------------------------------------------------------------- map part

function cornersLngLat(center: LatLng, widthM: number, aspect: number, rotationDeg: number) {
  return overlayCorners({ x: 0, y: 0 }, widthM, aspect, rotationDeg).map((v) => {
    const p = toLatLng(v, center)
    return [p.lng, p.lat] as [number, number]
  })
}

/** Draws the image on the map under the editor's layers. Only while `visible` (the Draw step). */
export function PlanOverlayLayer({ overlay, visible }: { overlay: PlanOverlay; visible: boolean }) {
  const map = useMap()
  const { image, center, widthM, rotationDeg, opacity, moveMode } = overlay.state
  const latest = useRef(overlay)
  latest.current = overlay
  const show = visible && !!image
  const url = image?.url
  const aspect = image?.aspect ?? 1

  // The image source and its raster layer, just below the first editor layer ('layout-...').
  useEffect(() => {
    if (!map || !show || !url) return
    const s = latest.current.state
    if (map.getSource(SRC)) return
    map.addSource(SRC, { type: 'image', url, coordinates: cornersLngLat(s.center, s.widthM, s.image?.aspect ?? 1, s.rotationDeg) as never })
    const beforeId = map.getStyle().layers.find((l) => l.id.startsWith('layout-'))?.id
    map.addLayer({ id: LAYER, type: 'raster', source: SRC, paint: { 'raster-opacity': s.opacity, 'raster-fade-duration': 0 } }, beforeId)
    return () => {
      try {
        if (map.getLayer(LAYER)) map.removeLayer(LAYER)
        if (map.getSource(SRC)) map.removeSource(SRC)
      } catch {
        // the map is already gone
      }
    }
  }, [map, show, url])

  useEffect(() => {
    if (!map || !show) return
    const source = map.getSource(SRC) as ImageSource | undefined
    source?.setCoordinates(cornersLngLat(center, widthM, aspect, rotationDeg) as never)
  }, [map, show, url, center, widthM, aspect, rotationDeg])

  useEffect(() => {
    if (!map || !show || !map.getLayer(LAYER)) return
    map.setPaintProperty(LAYER, 'raster-opacity', opacity)
  }, [map, show, url, opacity])

  // Move image: dragging on the image moves it (the map does not pan); dragging anywhere else pans as usual.
  useEffect(() => {
    if (!map || !show || !moveMode) return
    const canvas = map.getCanvas()
    canvas.style.cursor = 'move'
    let last: { lat: number; lng: number } | null = null

    const onDown = (e: MapMouseEvent | MapTouchEvent) => {
      if ('points' in e && e.points.length > 1) return // pinch zoom
      const s = latest.current.state
      if (!s.image) return
      const p = toLocal({ lat: e.lngLat.lat, lng: e.lngLat.lng }, s.center)
      if (!insideCorners(p, overlayCorners({ x: 0, y: 0 }, s.widthM, s.image.aspect, s.rotationDeg))) return
      e.preventDefault() // stop the map panning so the image moves instead
      last = { lat: e.lngLat.lat, lng: e.lngLat.lng }
    }
    const onMove = (e: MapMouseEvent | MapTouchEvent) => {
      if (!last) return
      latest.current.shiftBy(e.lngLat.lat - last.lat, e.lngLat.lng - last.lng)
      last = { lat: e.lngLat.lat, lng: e.lngLat.lng }
    }
    const onUp = () => {
      last = null
    }
    map.on('mousedown', onDown)
    map.on('touchstart', onDown)
    map.on('mousemove', onMove)
    map.on('touchmove', onMove)
    map.on('mouseup', onUp)
    map.on('touchend', onUp)
    map.on('touchcancel', onUp)
    window.addEventListener('mouseup', onUp)
    return () => {
      map.off('mousedown', onDown)
      map.off('touchstart', onDown)
      map.off('mousemove', onMove)
      map.off('touchmove', onMove)
      map.off('mouseup', onUp)
      map.off('touchend', onUp)
      map.off('touchcancel', onUp)
      window.removeEventListener('mouseup', onUp)
      canvas.style.cursor = ''
    }
  }, [map, show, moveMode])

  return null
}

// ---------------------------------------------------------------- panel part

/** Draw step: put the image on the map, line it up, then trace over it or let the AI read it. */
export function PlanOverlayPanel({ overlay, editor }: { overlay: PlanOverlay; editor: Editor }) {
  const { state, patch, load, remove, nudge, toggleMove, read, undoRead } = overlay
  const { image, widthM, rotationDeg, opacity, moveMode, status } = state
  const [nudgeM, setNudgeM] = useState(1)
  // The width field keeps what is typed; only a whole value from 10 to 2000 reaches the image, so typing "150" does not pass through 10, 105 and 1050.
  const [widthText, setWidthText] = useState(String(widthM))
  useEffect(() => setWidthText(String(widthM)), [widthM])
  const fileInput = useRef<HTMLInputElement>(null)
  const reading = status.kind === 'reading'
  const showRead = state.read && editor.layout === state.read.after // until the user edits anything
  const step = Math.max(0.5, nudgeM || 1)

  return (
    <details className="sketch plan-overlay" open>
      <summary>Put a plan image on the map</summary>
      <p className="muted small">
        A photo of your plan, a printed layout or a screenshot of a map. Line it up with the streets, then trace over it or let the AI read it.
      </p>
      <div className="row">
        <button type="button" className="btn" disabled={status.kind === 'loading' || reading} onClick={() => fileInput.current?.click()}>
          {status.kind === 'loading' ? 'Opening the image' : image ? 'Choose another image' : 'Choose an image'}
        </button>
        <input
          ref={fileInput}
          type="file"
          className="plan-overlay-file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void load(f)
          }}
        />
      </div>
      <p className="muted small">{PRIVACY_LINE}</p>
      {status.kind === 'error' && <p className="small">{status.message}</p>}

      {image && (
        <div className="editor-box">
          <div className="field-grid">
            <label className="field">
              Width of the image (m)
              <input
                type="number"
                min={10}
                max={2000}
                step={5}
                value={widthText}
                disabled={reading}
                onChange={(e) => {
                  setWidthText(e.target.value)
                  const v = Number(e.target.value)
                  if (e.target.value !== '' && Number.isFinite(v) && v >= 10 && v <= 2000) patch({ widthM: v })
                }}
                onBlur={() => setWidthText(String(widthM))}
              />
            </label>
            <label className="field">
              Nudge by (m)
              <input type="number" min={0.5} max={100} step={0.5} value={nudgeM} onChange={(e) => setNudgeM(Number(e.target.value))} />
            </label>
          </div>
          <label className="field">
            Rotate: {rotationDeg} degrees
            <input type="range" min={-180} max={180} step={1} value={rotationDeg} onChange={(e) => patch({ rotationDeg: Number(e.target.value) })} />
          </label>
          <label className="field">
            Fade: {Math.round(opacity * 100)}% visible
            <input type="range" min={10} max={100} step={5} value={Math.round(opacity * 100)} onChange={(e) => patch({ opacity: Number(e.target.value) / 100 })} />
          </label>
          <div className="row">
            <button type="button" className={moveMode ? 'tool tool-on' : 'tool'} aria-pressed={moveMode} onClick={toggleMove}>
              Move image
            </button>
          </div>
          {moveMode && <p className="muted small">Drag the image on the map. Dragging outside it still moves the map.</p>}
          <div className="row plan-nudge" role="group" aria-label="Nudge the image">
            <button type="button" className="btn" onClick={() => nudge(-step, 0)}>
              Left
            </button>
            <button type="button" className="btn" onClick={() => nudge(0, step)}>
              Up
            </button>
            <button type="button" className="btn" onClick={() => nudge(0, -step)}>
              Down
            </button>
            <button type="button" className="btn" onClick={() => nudge(step, 0)}>
              Right
            </button>
          </div>
          <div className="row">
            <button type="button" className="btn btn-main" disabled={reading} onClick={() => void read()}>
              {reading ? 'Reading the plan' : 'Read this plan'}
            </button>
            <button type="button" className="btn" onClick={remove}>
              Remove
            </button>
          </div>
          {reading && <p className="muted small">This takes 5 to 10 seconds. You can keep lining up the image.</p>}
        </div>
      )}

      {showRead && state.read && (
        <div className="editor-box plan-read">
          <p>
            <strong>{AI_NOTE}</strong>
          </p>
          <p className="small">
            Added {state.read.summary}. Sizes are rough: check each gate width and each shape before you run.
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={undoRead}>
              Undo this read
            </button>
          </div>
        </div>
      )}
    </details>
  )
}
