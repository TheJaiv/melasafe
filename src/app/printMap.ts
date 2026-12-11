// Map picture for the printed plan. The browser-only part of the print pack (not unit tested; checked in a real browser).
//
// MapLibre does not keep its drawing buffer, so `canvas.toDataURL()` from outside a frame comes out blank.
// Instead the picture is taken inside a 'render' callback, right after a frame is drawn. The plan pins
// (P1, S1, B1, V1) are page elements, not map layers, so they are drawn on top here from `mapPins`.
import type { Map as MapLibreMap } from 'maplibre-gl'
import { toLatLng } from '../shared/geo'
import type { Layout } from '../shared/types'
import type { MapPin } from './printText'

type Bounds = [[number, number], [number, number]]

/** The walk area as [west, south] to [east, north] in lng/lat. */
function venueBounds(layout: Layout): Bounds {
  const { min, max } = layout.walkArea
  const ll = [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }].map((v) => toLatLng(v, layout.origin))
  const lngs = ll.map((p) => p.lng)
  const lats = ll.map((p) => p.lat)
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ]
}

/** Resolves when the map next goes idle (tiles loaded), or after `ms` (it may be offline). */
function whenIdle(map: MapLibreMap, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    map.once('idle', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** A pin like the ones on the screen map: dark label, parking a little lighter, banners white with an arrow. */
function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, pin: MapPin, k: number, bearing: number) {
  ctx.font = `600 ${12 * k}px system-ui, -apple-system, 'Segoe UI', sans-serif`
  ctx.textBaseline = 'middle'
  const sign = pin.kind === 'sign'
  const textW = ctx.measureText(pin.label).width
  const padX = 5 * k
  const arrowW = sign ? 12 * k : 0
  const w = textW + padX * 2 + arrowW
  const h = 18 * k
  const left = x - w / 2
  const top = y - h / 2

  roundRect(ctx, left, top, w, h, pin.kind === 'barricade' ? 0 : pin.kind === 'post' ? h / 2 : 3 * k)
  ctx.fillStyle = sign ? '#fff' : pin.kind === 'parking' ? '#55554f' : '#1a1a1a'
  ctx.fill()
  ctx.lineWidth = 2 * k
  ctx.strokeStyle = sign ? '#1a1a1a' : '#fff'
  ctx.stroke()

  ctx.fillStyle = sign ? '#1a1a1a' : '#fff'
  ctx.textAlign = 'left'
  ctx.fillText(pin.label, left + padX + arrowW, y)

  if (sign) {
    // Small arrow turned the way the route goes on (north up, so the map's own rotation is taken off).
    ctx.save()
    ctx.translate(left + padX + 4 * k, y)
    ctx.rotate((((pin.headingDeg ?? 0) - bearing) * Math.PI) / 180)
    ctx.beginPath()
    ctx.moveTo(0, -6 * k)
    ctx.lineTo(4.5 * k, 2 * k)
    ctx.lineTo(1.2 * k, 2 * k)
    ctx.lineTo(1.2 * k, 6 * k)
    ctx.lineTo(-1.2 * k, 6 * k)
    ctx.lineTo(-1.2 * k, 2 * k)
    ctx.lineTo(-4.5 * k, 2 * k)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}

/**
 * A PNG data URL of the whole venue with the plan pins on it, or null if the map cannot give a picture
 * (no WebGL, or the frame never came). The camera is moved to fit the venue for the shot and put back after.
 */
export async function captureMapImage(map: MapLibreMap, layout: Layout, pins: MapPin[]): Promise<string | null> {
  const camera = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
  const wasMoving = map.isMoving() // mid-flight, there is no steady view to put back
  try {
    map.fitBounds(venueBounds(layout), { padding: 40, maxZoom: 18, bearing: 0, pitch: 0, animate: false })
    await whenIdle(map, 4000) // tiles for the new view, if the real map is showing

    let url: string | null = null
    // The canvas is only readable during the frame it was drawn in, so read it inside a render callback.
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 3000)
      map.once('render', () => {
        clearTimeout(timer)
        try {
          url = composite(map, layout, pins)
        } catch {
          url = null // tainted canvas, lost context, ...
        }
        resolve()
      })
      map.triggerRepaint()
    })
    return url
  } finally {
    if (!wasMoving) map.jumpTo(camera)
  }
}

function composite(map: MapLibreMap, layout: Layout, pins: MapPin[]): string | null {
  const canvas = map.getCanvas()
  const width = map.getContainer().clientWidth
  if (!canvas.width || !canvas.height || !width) return null
  const k = canvas.width / width // device pixels per screen pixel
  const px = (p: { x: number; y: number }) => {
    const g = toLatLng(p, layout.origin)
    const at = map.project([g.lng, g.lat])
    return { x: at.x * k, y: at.y * k }
  }

  // Crop to the venue (its box and every pin), so the printed picture is not mostly empty margin.
  const { min, max } = layout.walkArea
  const spots = [min, max, { x: min.x, y: max.y }, { x: max.x, y: min.y }, ...pins.map((p) => p.p)].map(px)
  const pad = 30 * k
  const x0 = Math.max(0, Math.floor(Math.min(...spots.map((s) => s.x)) - pad))
  const y0 = Math.max(0, Math.floor(Math.min(...spots.map((s) => s.y)) - pad))
  const x1 = Math.min(canvas.width, Math.ceil(Math.max(...spots.map((s) => s.x)) + pad))
  const y1 = Math.min(canvas.height, Math.ceil(Math.max(...spots.map((s) => s.y)) + pad))
  if (x1 - x0 < 50 || y1 - y0 < 50) return null

  const out = document.createElement('canvas')
  out.width = x1 - x0
  out.height = y1 - y0
  const ctx = out.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  // The picture is printed about 15 cm wide: pins sized for that, not for the screen.
  const pinScale = Math.max(k, out.width / 600)
  for (const pin of pins) {
    const at = px(pin.p)
    drawPin(ctx, at.x - x0, at.y - y0, pin, pinScale, map.getBearing())
  }
  return out.toDataURL('image/png')
}
