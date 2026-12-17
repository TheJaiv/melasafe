// A43: what goes in the visitor link, made in the organiser's browser from the run on screen. Apart from visitorLink.ts because this
// side needs the simulator's code and the visitor's phone must not load it.
import type { EventPlan, Layout, LayoutElement, Scenario, SimResult, Vec2 } from '../shared/types'
import { crowdAlerts, type AlertCard } from '../sim/alerts'
import { visitorSummary, type VisitorPlace } from '../sim/visitor'
import { isExitRun } from './firstScreens'
import { QR_MAX_CHARS } from './planLink'
import { reachOf } from './results/reach'
import { clockValue } from './scenario'
import { segDist } from './tileBuildings'
import { visitorLink, type VisitorPayload } from './visitorLink'

export interface VisitorExtras {
  /** "2026-12-31" */
  date?: string
  helpline?: string
  wear?: string
  /** Id of the post the organiser picked to meet at. */
  meetAt?: string
  /** The cards after their check in the simulator (A44); unset, they go in unchecked. */
  alerts?: AlertCard[]
  /** The event alerts are sent to (C25). */
  live?: string
}

/** Longer than any address the app runs at, so the link fits wherever it is made. */
const LONG_ORIGIN = `https://${'x'.repeat(42)}`
const metre = (p: Vec2): Vec2 => ({ x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 }) // + 0: -0 does not survive JSON
const middle = (pts: Vec2[]): Vec2 => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })
const onMetre = <T extends VisitorPlace>(list: T[]): T[] => list.map((p) => ({ ...p, at: metre(p.at) }))

/**
 * Null when there is nothing honest to tell a visitor: the run has no frames yet (a demo's saved result), everyone leaves, or the app
 * itself gives no verdict because too many people could not get in (B45).
 */
export async function visitorPayload(layout: Layout, scenario: Scenario, result: SimResult, plan: EventPlan, extras: VisitorExtras = {}): Promise<VisitorPayload | null> {
  if (isExitRun(scenario) || reachOf(result, scenario).level === 'none') return null
  const summary = visitorSummary(layout, scenario, result, plan)
  if (!summary) return null
  const of = (kind: LayoutElement['kind']) => layout.elements.filter((e) => e.kind === kind && e.points.length > 0)
  const places = (list: LayoutElement[]): VisitorPlace[] => list.map((e) => ({ name: e.label ?? '', at: metre(middle(e.points)) }))
  const said = (v?: string) => v?.trim() || undefined
  const helpline = said(extras.helpline)
  const wear = said(extras.wear)
  const picked = summary.posts.find((v) => v.id === extras.meetAt)?.id ?? summary.meetAt
  const alerts = (extras.alerts ?? crowdAlerts(layout, scenario, result, summary)).map((c) => ({ ...c, at: metre(c.at) }))
  const payload: VisitorPayload = {
    v: 1,
    kind: 'visitor',
    event: scenario.name,
    place: layout.name,
    ...(extras.date && { date: extras.date }),
    start: clockValue(scenario.startClock, 0),
    origin: { lat: Math.round(layout.origin.lat * 1e6) / 1e6, lng: Math.round(layout.origin.lng * 1e6) / 1e6 },
    spot: of('target').map((e) => e.points.map(metre)),
    from: places(of('spawn')),
    dropoffs: places(of('dropoff')),
    exits: places(of('gate').filter((g) => g.role !== 'entry')),
    ...(helpline && { helpline }),
    ...(wear && { wear }),
    ...summary,
    waysIn: onMetre(summary.waysIn),
    parking: onMetre(summary.parking),
    posts: onMetre(summary.posts),
    ...(picked && { meetAt: picked }),
    ...(alerts.length > 0 && { alerts }),
    ...(extras.live && { live: extras.live }),
  }
  return fitted(payload, onePerName(of('target')))
}

/** Keeps the first `n` gate alerts; "full" is never dropped. */
function fewerAlerts(p: VisitorPayload, n: number): VisitorPayload {
  const { alerts, ...rest } = p
  const kept = [...(alerts ?? []).filter((c) => c.id !== 'full').slice(0, n), ...(alerts ?? []).filter((c) => c.id === 'full')]
  return kept.length > 0 ? { ...rest, alerts: kept } : rest
}

/** The least cut that fits a QR code: first the third alert, then coarser outlines, then one outline round all parts of a place, then
 * no volunteers' duties, then not where people come from, then fewer alerts. If even that is too long the link still works, and
 * `qrPath` gives no code for it. */
async function fitted(all: VisitorPayload, round: Vec2[][]): Promise<VisitorPayload> {
  if ((await visitorLink(LONG_ORIGIN, all)).length <= QR_MAX_CHARS) return all
  const full = fewerAlerts(all, 2)
  const spots = (outlines: Vec2[][], m: number) => ({ ...full, spot: outlines.map((o) => simplifyOutline(o, m)) })
  const smallest = spots(round, 8)
  const noDuties = { ...smallest, posts: smallest.posts.map((v) => ({ ...v, duty: '' })) }
  const noFrom = { ...noDuties, from: [] }
  const tries = [full, spots(full.spot, 1), spots(full.spot, 2), spots(full.spot, 4), spots(round, 2), smallest, noDuties, noFrom, fewerAlerts(noFrom, 1), fewerAlerts(noFrom, 0)]
  for (const t of tries) if ((await visitorLink(LONG_ORIGIN, t)).length <= QR_MAX_CHARS) return t
  return tries[tries.length - 1]
}

/** The parts of a place (the Chinnaswamy stadium has 278) as one outline round them all, the shape a rubber band takes. Parts with the
 * same name are one place, as in the simulator. */
function onePerName(targets: LayoutElement[]): Vec2[][] {
  const names = [...new Set(targets.map((e) => e.label))]
  return names.map((name) => {
    const points = targets.filter((e) => e.label === name).flatMap((e) => e.points.map(metre)).sort((a, b) => a.x - b.x || a.y - b.y)
    const side = (from: Vec2[]) => {
      const out: Vec2[] = []
      for (const p of from) {
        for (let a = out.at(-2), b = out.at(-1); a && b && (b.x - a.x) * (p.y - a.y) <= (b.y - a.y) * (p.x - a.x); a = out.at(-2), b = out.at(-1)) out.pop()
        out.push(p)
      }
      return out.slice(0, -1)
    }
    return [...side(points), ...side([...points].reverse())]
  })
}

/** A closed outline with the corners that stand out less than `tolerance` metres left out (Douglas and Peucker), never under 3. */
export function simplifyOutline(points: Vec2[], tolerance: number): Vec2[] {
  if (points.length <= 3) return points
  const line = (pts: Vec2[]): Vec2[] => {
    const off = pts.map((p) => segDist(p, pts[0], pts[pts.length - 1]))
    const far = off.indexOf(Math.max(...off))
    if (off[far] <= tolerance) return [pts[0], pts[pts.length - 1]]
    return [...line(pts.slice(0, far + 1)).slice(0, -1), ...line(pts.slice(far))]
  }
  // Two halves, split at the corner farthest from the first one.
  const away = points.map((p) => Math.hypot(p.x - points[0].x, p.y - points[0].y))
  const half = away.indexOf(Math.max(...away))
  const out = [...line(points.slice(0, half + 1)).slice(0, -1), ...line([...points.slice(half), points[0]]).slice(0, -1)]
  return out.length >= 3 ? out : points
}
