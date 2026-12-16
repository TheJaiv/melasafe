import { DENSITY_AMBER, DENSITY_DANGER, type Box, type Frame, type Layout, type Vec2 } from '../../shared/types'

// Where the crowd packed during a run, for the heatmap on the /check answer (B31). Same count as the
// back-test maps: minutes with someone at crush density in each 2 m square. Read from the frames; the
// simulation is not touched.

export const CELL_M = 2

export interface CrowdCell {
  /** South-west corner, local metres. */
  x: number
  y: number
  /** Minutes with someone at 5 people/m² or more. */
  danger: number
  /** Minutes with someone at 3 people/m² or more. */
  busy: number
  // Both 0: people walked here, never crowded.
}

export function crowdCells(frames: Pick<Frame, 'tSec' | 'people' | 'peopleDensity'>[], area: Box, cell = CELL_M): CrowdCell[] {
  if (frames.length < 2) return []
  const minutes = (frames[1].tSec - frames[0].tSec) / 60
  const cols = Math.ceil((area.max.x - area.min.x) / cell)
  const rows = Math.ceil((area.max.y - area.min.y) / cell)
  const found = new Map<number, CrowdCell>()
  for (const f of frames) {
    // The densest person in a square counts for it, once per frame.
    const now = new Map<number, number>()
    for (let i = 0; i < f.peopleDensity.length; i++) {
      const density = f.peopleDensity[i]
      const c = Math.floor((f.people[2 * i] - area.min.x) / cell)
      const r = Math.floor((f.people[2 * i + 1] - area.min.y) / cell)
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue
      const k = r * cols + c
      now.set(k, Math.max(now.get(k) ?? 0, density))
    }
    for (const [k, density] of now) {
      let at = found.get(k)
      if (!at) {
        at = { x: area.min.x + (k % cols) * cell, y: area.min.y + Math.floor(k / cols) * cell, danger: 0, busy: 0 }
        found.set(k, at)
      }
      if (density >= DENSITY_AMBER) at.busy += minutes
      if (density >= DENSITY_DANGER) at.danger += minutes
    }
  }
  return [...found.values()]
}

/** How strong the red of a crush square is: full for the longest, a brief one still clearly there. */
export const shade = (minutes: number, longest: number) => Math.round((0.4 + 0.6 * (longest ? minutes / longest : 0)) * 100) / 100

/** The squares as one path per colour, with neighbours in a row joined: a stadium's 29,000 squares would otherwise be
 * 2 MB of rectangles. SVG coordinates, so north is up. */
export function squarePaths(cells: CrowdCell[], cell = CELL_M): { fill: string; opacity: number; d: string }[] {
  const longest = Math.max(0, ...cells.map((c) => c.danger))
  const paths = new Map<string, { fill: string; opacity: number; d: string }>()
  let run: { key: string; x: number; y: number; width: number } | null = null
  const close = () => {
    if (run) paths.get(run.key)!.d += `M${run.x} ${-run.y - cell}h${run.width}v${cell}h${-run.width}z`
  }
  for (const c of [...cells].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const fill = c.danger ? '#d0021b' : c.busy ? '#e8a400' : '#8a8a82'
    const opacity = c.danger ? shade(c.danger, longest) : c.busy ? 0.45 : 0.14
    const key = `${fill} ${opacity}`
    if (!paths.has(key)) paths.set(key, { fill, opacity, d: '' })
    if (run && run.key === key && run.y === c.y && Math.abs(run.x + run.width - c.x) < 1e-6) run.width += cell
    else {
      close()
      run = { key, x: c.x, y: c.y, width: cell }
    }
  }
  close()
  return [...paths.values()]
}

const MIN_SPAN_M = 80
const PAD_M = 20

/** The part of the place to draw, square. Where it got crowded: close around that, the event spot and the
 * gates, so the squares are big enough to read on a phone. Where it never did: the ways in too, so the whole
 * walk shows. */
export function focusBox(layout: Layout, cells: CrowdCell[], cell = CELL_M): Box {
  const points: Vec2[] = cells.filter((c) => c.busy).flatMap((c) => [c, { x: c.x + cell, y: c.y + cell }])
  const calm = !points.length
  for (const e of layout.elements) if (e.kind === 'target' || e.kind === 'gate' || (calm && e.kind === 'spawn')) points.push(...e.points)
  const { min, max } = layout.walkArea
  if (!points.length) return layout.walkArea
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const span = Math.min(
    Math.max(MIN_SPAN_M, Math.max(...xs) - Math.min(...xs) + 2 * PAD_M, Math.max(...ys) - Math.min(...ys) + 2 * PAD_M),
    Math.max(max.x - min.x, max.y - min.y),
  )
  // Centred on the content, then slid back inside the area.
  const start = (lo: number, hi: number, from: number, to: number) => Math.max(from, Math.min((lo + hi - span) / 2, to - span))
  const x = start(Math.min(...xs), Math.max(...xs), min.x, max.x)
  const y = start(Math.min(...ys), Math.max(...ys), min.y, max.y)
  return { min: { x, y }, max: { x: x + span, y: y + span } }
}

/** The part of the place the live maps show first: the crowd, or the worst spot in a long thin place (the Elphinstone platforms), which
 * would be a thread on a wide map. */
export function mapBox(layout: Layout, cells: CrowdCell[], worst: Vec2): Box {
  const { min, max } = layout.walkArea
  if ((max.y - min.y) / Math.max(1, max.x - min.x) <= 2.5) return focusBox(layout, cells)
  return boxRound(worst)
}

export const boxRound = (p: Vec2): Box => ({ min: { x: p.x - 45, y: p.y - 22 }, max: { x: p.x + 45, y: p.y + 22 } })

export interface Label {
  p: Vec2
  text: string
  /** Written to the left of the point, near the right edge. */
  left: boolean
}

/** Short names that do not run into each other: the first one asked for wins, the rest are dropped. */
export function placeLabels(wanted: { p: Vec2; text: string }[], box: Box, size: number): Label[] {
  const placed: (Label & { from: number; to: number })[] = []
  for (const w of wanted) {
    if (w.p.x < box.min.x || w.p.x > box.max.x || w.p.y < box.min.y || w.p.y > box.max.y) continue
    const text = w.text.split(' (')[0]
    const width = text.length * size * 0.55 // about what the font takes
    const left = w.p.x + width + size > box.max.x
    const from = left ? w.p.x - width - size * 0.5 : w.p.x + size * 0.5
    const to = from + width
    if (placed.some((o) => Math.abs(o.p.y - w.p.y) < size * 1.2 && from < o.to && o.from < to)) continue
    placed.push({ p: w.p, text, left, from, to })
  }
  return placed
}

/** A round length for the scale bar, about a quarter of the picture. */
export const scaleBar = (span: number) => [10, 20, 50, 100, 200].reduce((best, m) => (m <= span / 4 ? m : best), 10)
