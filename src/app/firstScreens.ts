// B23: what an everyone-leaves run and the guest gate say (pure, tested).
import { DENSITY_DANGER, type EventPlan, type Layout, type LayoutElement, type Metrics, type Scenario, type Vec2 } from '../shared/types'

export const isExitRun = (scenario: Scenario) => scenario.mode === 'exit-all'

// The sim's duties are written for people coming in (src/sim/barricades.ts). On a run where everyone leaves, say what helps people out.
const EXIT_DUTIES: [string, string][] = [
  ['Keep the gate clear; stop entry if people stand still inside', 'Keep the way out clear and moving; stop people stopping in the gateway'],
  ['Keep people moving; if it gets packed, tell the gate to pause entry', 'Keep the stairs and ways out moving; stop people stopping on landings and in doorways'],
]

/** The plan for an everyone-leaves run: no banners for people walking in, and duties about getting people out, not stopping entry. */
export function forExitRun(plan: EventPlan): EventPlan {
  return {
    ...plan,
    signs: plan.signs.filter((s) => s.audience !== 'walk'),
    posts: plan.posts.map((p) => ({ ...p, duty: EXIT_DUTIES.reduce((d, [from, to]) => d.split(from).join(to), p.duty) })),
    timeline: plan.timeline.map((t) => ({ ...t, text: t.text.split(': pause entry and let people in in batches').join(': hold people back and let them out in batches') })),
  }
}

const mid = (pts: Vec2[]): Vec2 => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })

/** The gate the run flags for crush risk: the gate nearest the peak, when the peak reached crush risk within 25 m of it. */
export function flaggedGate(layout: Layout, metrics?: Metrics | null): LayoutElement | undefined {
  if (!metrics || metrics.peakDensity < DENSITY_DANGER) return undefined
  const at = metrics.peakDensityAt
  const gates = layout.elements.filter((e) => e.kind === 'gate' && e.points.length > 0)
  const d = (g: LayoutElement) => Math.hypot(mid(g.points).x - at.x, mid(g.points).y - at.y)
  const nearest = [...gates].sort((a, b) => d(a) - d(b))[0]
  return nearest && d(nearest) <= 25 ? nearest : undefined
}

/** Gates guests may be sent to, widest first: never the flagged one while another gate is left. */
export function guestGates(layout: Layout, metrics?: Metrics | null): LayoutElement[] {
  const width = (g: LayoutElement) =>
    g.width ?? (g.points.length > 1 ? Math.hypot(g.points[1].x - g.points[0].x, g.points[1].y - g.points[0].y) : 0)
  const entry = layout.elements
    .filter((e) => e.kind === 'gate' && e.points.length > 0 && e.role !== 'exit')
    .sort((a, b) => width(b) - width(a))
  const flagged = flaggedGate(layout, metrics)
  const safe = entry.filter((g) => g !== flagged)
  return safe.length ? safe : entry
}
