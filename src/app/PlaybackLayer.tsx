import { useEffect, useRef, useState } from 'react'
import { toLatLng } from '../shared/geo'
import type { Box, Layout, SimResult, Vec2 } from '../shared/types'
import { useMap } from './MapView'
import { advanceTime, frameAt, interpolatePeople, roadLine, roadLoadColor } from './playback'
import { densityBand } from './scenario'
import { crowdCells, focusBox } from './simple/crowd'
import { Timeline } from './Timeline'

const PERSON_M = 0.45 // drawn size of a person in metres (kept between 1.2 and 4 px)

/** Playback clock: time in sim seconds, play/pause and speed. Starts again whenever `restartOn` changes. With `loopFrom` it
 * plays from there to `endSec` again and again (B40), and stands still at first for people who ask for less motion. */
export function usePlaybackClock(endSec: number, restartOn: unknown, { loopFrom, startSpeed = 4, startClock }: { loopFrom?: number; startSpeed?: number; startClock?: string } = {}) {
  const start = loopFrom ?? 0
  const [t, setT] = useState(start)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<number>(startSpeed)

  useEffect(() => {
    setT(start)
    setPlaying(loopFrom === undefined || !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [restartOn])

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const dt = now - last
      last = now
      setT((prev) => {
        const r = advanceTime(prev, dt, speed, endSec)
        if (r.ended && loopFrom !== undefined) return loopFrom
        if (r.ended) setPlaying(false)
        return r.t
      })
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, endSec, loopFrom])

  const timeline = (
    <Timeline
      t={t}
      endSec={endSec}
      startClock={startClock}
      playing={playing}
      speed={speed}
      onPlay={() => {
        if (t >= endSec) setT(0)
        setPlaying(true)
      }}
      onPause={() => setPlaying(false)}
      onSpeed={setSpeed}
      onSeek={(v) => {
        setPlaying(false)
        setT(v)
      }}
    />
  )
  return { t, timeline, playing, setPlaying, speed, setSpeed }
}

export const endOf = (result: SimResult) => (result.frames.length ? result.frames[result.frames.length - 1].tSec : 0)

/** Moves the map in on the part where the crowd is, once per run, and back out to the whole venue when it goes away. */
export function ZoomToCrowd({ layout, result }: { layout: Layout; result: SimResult }) {
  const map = useMap()
  useEffect(() => {
    if (!map) return
    const fit = ({ min, max }: Box, padding: number) => {
      const sw = toLatLng(min, layout.origin)
      const ne = toLatLng(max, layout.origin)
      map.fitBounds([[sw.lng, sw.lat], [ne.lng, ne.lat]], { padding, maxZoom: 20, animate: false })
    }
    // After MapView's own move to the whole venue, which runs in the same turn when the map has just loaded.
    const later = setTimeout(() => fit(focusBox(layout, crowdCells(result.frames, layout.walkArea)), 8), 0)
    return () => {
      clearTimeout(later)
      try {
        fit(layout.walkArea, 40)
      } catch {
        // the map itself is going away
      }
    }
  }, [map, result])
  return null
}

/** Plays a SimResult over the map: a canvas for people, cars and road load, plus the timeline. */
export function Playback({ result, layout, startClock }: { result: SimResult; layout: Layout; startClock?: string }) {
  const { t, timeline } = usePlaybackClock(endOf(result), result, { startClock })
  return (
    <>
      <ZoomToCrowd layout={layout} result={result} />
      <PlaybackCanvas result={result} layout={layout} t={t} />
      {timeline}
    </>
  )
}

/** Draws one run at time `t` on a canvas over the map from useMap(). `roads` false: an event with nobody in a car has none to show. */
export function PlaybackCanvas({ result, layout, t, roads = true }: { result: SimResult; layout: Layout; t: number; roads?: boolean }) {
  const map = useMap()
  const canvas = useRef<HTMLCanvasElement>(null)
  const frames = result.frames

  // Draw now, and again whenever the map moves.
  const drawRef = useRef<() => void>(() => {})
  drawRef.current = () => {
    const c = canvas.current
    if (!map || !c || !frames.length) return
    const dpr = window.devicePixelRatio || 1
    const w = c.clientWidth
    const h = c.clientHeight
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    // Local metres -> screen pixels: project three points once, then it is a straight affine map.
    const proj = (v: Vec2) => {
      const p = toLatLng(v, layout.origin)
      return map.project([p.lng, p.lat])
    }
    const o = proj({ x: 0, y: 0 })
    const ex = proj({ x: 100, y: 0 })
    const ny = proj({ x: 0, y: 100 })
    const ax = (ex.x - o.x) / 100
    const ay = (ex.y - o.y) / 100
    const bx = (ny.x - o.x) / 100
    const by = (ny.y - o.y) / 100
    const sx = (x: number, y: number) => o.x + x * ax + y * bx
    const sy = (x: number, y: number) => o.y + x * ay + y * by
    const pxPerM = Math.hypot(ax, ay)

    const { index, fraction } = frameAt(frames, t)
    const f = frames[index]

    // Roads by load.
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const seg of roads ? layout.roads.segments : []) {
      const load = f.roadLoad[seg.id]
      if (load === undefined || seg.points.length < 2) continue
      const line = roadLine(load)
      ctx.lineWidth = line.width
      ctx.globalAlpha = line.alpha
      ctx.strokeStyle = roadLoadColor(load)
      ctx.beginPath()
      seg.points.forEach((p, i) => (i ? ctx.lineTo(sx(p.x, p.y), sy(p.x, p.y)) : ctx.moveTo(sx(p.x, p.y), sy(p.x, p.y))))
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Cars: small dark squares.
    ctx.fillStyle = '#1a1a1a'
    for (let i = 0; i + 1 < f.cars.length; i += 2) ctx.fillRect(sx(f.cars[i], f.cars[i + 1]) - 2, sy(f.cars[i], f.cars[i + 1]) - 2, 4, 4)

    // People, one path per density colour.
    const people = interpolatePeople(f, frames[index + 1], fraction)
    const r = Math.max(1.2, Math.min(4, PERSON_M * pxPerM))
    const byColor = new Map<string, Path2D>()
    for (let i = 0, k = 0; i + 1 < people.length; i += 2, k++) {
      const color = densityBand(f.peopleDensity[k] ?? 0).color
      let path = byColor.get(color)
      if (!path) byColor.set(color, (path = new Path2D()))
      const x = sx(people[i], people[i + 1])
      const y = sy(people[i], people[i + 1])
      if (x < -r || y < -r || x > w + r || y > h + r) continue
      path.moveTo(x + r, y)
      path.arc(x, y, r, 0, Math.PI * 2)
    }
    for (const [color, path] of byColor) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
  }

  useEffect(() => drawRef.current())

  useEffect(() => {
    if (!map) return
    const redraw = () => drawRef.current()
    map.on('move', redraw)
    map.on('resize', redraw)
    return () => {
      map.off('move', redraw)
      map.off('resize', redraw)
    }
  }, [map])

  return <canvas ref={canvas} className="playback-canvas" aria-hidden="true" />
}
