// The moving crowd behind the front page's headline (B33): people walk in, queue at a gate and go on to the event.
// It is a drawing, not the simulation (src/sim/), and the page says so.

export type Walker = { x: number; y: number; speed: number; through: boolean; tx: number; ty: number; near: number }
export type Scene = { w: number; h: number; k: number; tick: number; wait: number; walkers: Walker[]; rand: () => number }

/** Places as fractions of the picture: people come from the right and the edges, the event is on the left. */
export const GATE = { x: 0.46, y: 0.5 }
export const TARGET = { x: 0.18, y: 0.5 }
export const ENTRIES = [
  { x: 1.02, y: 0.14 },
  { x: 1.02, y: 0.5 },
  { x: 1.02, y: 0.86 },
  { x: 0.76, y: -0.03 },
  { x: 0.76, y: 1.03 },
]

/** Neighbours within 17 px at which a person is drawn amber, then red. */
export const PACKED = 6
export const CRUSHED = 9

function arrive(s: Scene, p: Walker, along = 0): Walker {
  const from = ENTRIES[Math.floor(s.rand() * ENTRIES.length)]
  const gx = GATE.x * s.w
  const gy = GATE.y * s.h
  const x = from.x * s.w + (s.rand() - 0.5) * 30 * s.k
  const y = from.y * s.h + (s.rand() - 0.5) * 0.1 * s.h
  p.x = x + (gx - x) * along
  p.y = y + (gy - y) * along
  p.through = false
  p.tx = TARGET.x * s.w + (s.rand() - 0.5) * 70 * s.k
  p.ty = TARGET.y * s.h + (s.rand() - 0.5) * 90 * s.k
  p.speed = (0.8 + s.rand() * 0.5) * s.k
  p.near = 0
  return p
}

export function newScene(w: number, h: number, rand: () => number = Math.random): Scene {
  const k = Math.min(1, Math.max(0.55, w / 700))
  const s: Scene = { w, h, k, tick: 0, wait: 0, walkers: [], rand }
  const count = Math.round(250 * k)
  for (let i = 0; i < count; i++) {
    s.walkers.push(arrive(s, { x: 0, y: 0, speed: 0, through: false, tx: 0, ty: 0, near: 0 }, rand() * 0.9))
  }
  return s
}

/** One frame. The gate lets one person through every few frames, faster and slower in turn, so the queue builds and clears. */
export function step(s: Scene): void {
  s.tick++
  if (s.wait > 0) s.wait--
  const gx = GATE.x * s.w
  const gy = GATE.y * s.h
  const apart = 9 * s.k
  const close = 17 * s.k
  const push = s.walkers.map(() => ({ x: 0, y: 0 }))
  for (const p of s.walkers) p.near = 0
  for (let i = 0; i < s.walkers.length; i++) {
    const a = s.walkers[i]
    for (let j = i + 1; j < s.walkers.length; j++) {
      const b = s.walkers[j]
      const dx = a.x - b.x
      const dy = a.y - b.y
      const d = Math.hypot(dx, dy)
      if (d >= close) continue
      a.near++
      b.near++
      if (d >= apart || d === 0) continue
      const f = ((apart - d) / apart) * 1.1
      push[i].x += (dx / d) * f
      push[i].y += (dy / d) * f
      push[j].x -= (dx / d) * f
      push[j].y -= (dy / d) * f
    }
  }
  s.walkers.forEach((p, i) => {
    const goal = p.through ? { x: p.tx, y: p.ty } : { x: gx, y: gy }
    const dx = goal.x - p.x
    const dy = goal.y - p.y
    const d = Math.hypot(dx, dy) || 1
    if (!p.through && d < 17 * s.k && s.wait === 0) {
      p.through = true
      s.wait = 2 + Math.round(Math.sin(s.tick / 220))
    }
    if (p.through && d < 6 * s.k) return void arrive(s, p)
    // Packed people slow down, so a queue grows outwards from the gate instead of piling on one spot.
    const pace = p.speed * (p.through || p.near < PACKED ? 1 : p.near < CRUSHED ? 0.5 : 0.3)
    p.x += (dx / d) * pace + push[i].x
    p.y += (dy / d) * pace + push[i].y
    if (!p.through && p.x < gx) p.x = gx // the wall
  })
}
