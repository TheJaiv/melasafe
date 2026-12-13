// The simple check at /check (B26): pure parts, tested. No simulation or number is changed here; this only builds
// the layout and scenario from a few answers, and words the result honestly.
import type { ElementKind, EventPlan, FixResult, Layout, LayoutElement, Scenario, Vec2 } from '../../shared/types'
import type { VerdictCard } from '../eventPlanView'
import { addEntrance, entrancesOf } from '../entrances'
import { isExample } from '../newPlace'
import { DWELL_SEC } from '../../sim/crowd'
import { area, withoutBuildings } from '../tileBuildings'

/** One tap makes a square this wide where people go. */
export const TARGET_SIZE_M = 20
/** A second tap this close to a way in is the same one (a double tap on a phone). */
const SAME_SPOT_M = 8
/** The quick check stops here; above it the full Expert view is the place (a run takes minutes). */
export const MAX_PEOPLE = 50_000
export const DEFAULT_START = '18:00'

export const inArea = (layout: Layout, p: Vec2) =>
  p.x >= layout.walkArea.min.x && p.x <= layout.walkArea.max.x && p.y >= layout.walkArea.min.y && p.y <= layout.walkArea.max.y

export const destination = (layout: Layout) => layout.elements.find((e) => e.kind === 'target')
export const waysIn = (layout: Layout) => layout.elements.filter((e) => e.kind === 'spawn')

/** The square where people go, centred on the tap and kept inside the simulated area. */
export function withDestination(layout: Layout, p: Vec2): Layout {
  const half = TARGET_SIZE_M / 2
  const { min, max } = layout.walkArea
  const x = Math.min(max.x - half, Math.max(min.x + half, p.x))
  const y = Math.min(max.y - half, Math.max(min.y + half, p.y))
  const target: LayoutElement = {
    id: 'target-1',
    kind: 'target',
    label: 'Event spot',
    points: [
      { x: x - half, y: y - half },
      { x: x + half, y: y - half },
      { x: x + half, y: y + half },
      { x: x - half, y: y + half },
    ],
  }
  // Entrances were marked on the old square's edge (B37), so they go with it.
  return { ...layout, elements: [target, ...layout.elements.filter((e) => e.kind !== 'target' && !e.id.startsWith('entrance-'))] }
}

const wayIn = (n: number, p: Vec2): LayoutElement => ({ id: `spawn-${n}`, kind: 'spawn', label: `Way in ${n}`, points: [p] })

/** `add` puts another way in; otherwise the tap moves the last one (or makes the first). Outside the area, nothing changes. */
export function withWayIn(layout: Layout, p: Vec2, add: boolean): Layout {
  if (!inArea(layout, p)) return layout
  const ways = waysIn(layout)
  if (add && ways.some((w) => Math.hypot(w.points[0].x - p.x, w.points[0].y - p.y) < SAME_SPOT_M)) return layout
  const keep = add ? ways : ways.slice(0, -1)
  const next = wayIn(keep.length + 1, p)
  return { ...layout, elements: [...layout.elements.filter((e) => e.kind !== 'spawn'), ...keep, next] }
}

/** The place people go with another edge: the building it is on, or the square again (B37). */
export const withEdge = (layout: Layout, points: Vec2[]): Layout => ({
  ...layout,
  elements: layout.elements.filter((e) => !e.id.startsWith('entrance-')).map((e) => (e.kind === 'target' ? { ...e, points } : e)),
})

/** A tap on the edge of the place marks an entrance; `add` keeps the ones before it, otherwise the tap moves the last one. Null
 * when the tap is too far from the edge. */
export function withEntrance(layout: Layout, p: Vec2, add: boolean): Layout | null {
  const place = destination(layout)
  if (!place) return null
  const last = entrancesOf(layout, place).at(-1)
  const from = add || !last ? layout : { ...layout, elements: layout.elements.filter((e) => e.id !== last.id) }
  return addEntrance(from, place.id, p, last?.width)
}

/** The queue (people a minute) on the square where people go; blank means no queue. */
export function withQueue(layout: Layout, perMin: number | null): Layout {
  return {
    ...layout,
    elements: layout.elements.map((e) => {
      if (e.kind !== 'target') return e
      const { throughputPerMin: _old, ...rest } = e
      return perMin ? { ...rest, throughputPerMin: perMin } : rest
    }),
  }
}

/** Everyone on foot, arriving in a rush (the Expert view's default, "Sudden rush"), over the hours picked. */
export function simpleScenario(people: number, hours: number, startClock: string): Scenario {
  const end = hours * 60
  return {
    name: 'Your event',
    mode: 'rush',
    walkers: people,
    cars: 0,
    twoWheelers: 0,
    peoplePerCar: 3,
    arrivalStartMin: 0,
    arrivalEndMin: end,
    durationMin: end + 30,
    seed: 42,
    startClock: startClock || DEFAULT_START,
    spreadToFreeGates: true, // a new plan (A36)
  }
}

/** "5,000" or " 5000 " to 5000; null for anything that is not a whole number above 0. */
export function parseCount(text: string): number | null {
  const t = text.replace(/[,\s]/g, '')
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? n : null
}

/** What this run knows nothing about, read from the drawing and the numbers, so it stays right for the example too. */
/** `blocked`: the map's buildings are in this run (B30), so it is no longer open ground. */
export function notCounted(layout: Layout, scenario: Scenario, blocked = false): string[] {
  const has = (kind: ElementKind) => layout.elements.some((e) => e.kind === kind)
  const lines: string[] = []
  const shapes = [
    ...(has('wall') ? [] : ['walls']),
    ...(has('gate') ? [] : ['gates']),
    ...(has('barrier') ? [] : ['barriers']),
    ...(has('stall') ? [] : ['stalls']),
  ]
  if (shapes.length) {
    const list = shapes.length === 1 ? shapes[0] : `${shapes.slice(0, -1).join(', ')} and ${shapes[shapes.length - 1]}`
    const entered = has('gate') && !has('wall') ? ' The place people go is walled, with the entrances marked.' : ''
    const through = has('wall')
      ? ''
      : entered + (blocked
        ? ' Buildings from the map do block the crowd here; ways through them that the map does not know are treated as solid.'
        : entered
          ? ' Around it the crowd walks over open ground, buildings included.'
          : ' The crowd in this check walks over open ground, buildings included.')
    lines.push(`${list.charAt(0).toUpperCase()}${list.slice(1)}: none are drawn.${through}`)
  }
  if (scenario.cars + scenario.twoWheelers === 0) lines.push('Cars, two-wheelers and parking: everyone is counted as on foot.')
  if (!layout.elements.some((e) => e.kind === 'target' && e.throughputPerMin)) {
    lines.push('A queue to get in: none is counted. A slow counter or door makes crowding worse.')
  }
  return lines
}

/** The same in a few words: "walls, stalls, cars and queues". The full lines are on How we know. */
export function notCountedShort(layout: Layout, scenario: Scenario): string {
  const has = (kind: ElementKind) => layout.elements.some((e) => e.kind === kind)
  const words = [
    ...(has('wall') ? [] : ['walls']),
    ...(has('gate') ? [] : ['gates']),
    ...(has('barrier') ? [] : ['barriers']),
    ...(has('stall') ? [] : ['stalls']),
    ...(scenario.cars + scenario.twoWheelers === 0 ? ['cars'] : []),
    ...(layout.elements.some((e) => e.kind === 'target' && e.throughputPerMin) ? [] : ['queues']),
  ]
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** A drawing with no walls is rough: its "safe" must not read as a clean one. An entrance (B37) alone does not make it complete. */
export const isRough = (layout: Layout) => !layout.elements.some((e) => e.kind === 'wall' || (e.kind === 'gate' && !e.id.startsWith('entrance-')))

export function headline(verdict: EventPlan['verdict'], rough: boolean): string {
  if (verdict === 'unsafe') return 'Not safe'
  if (verdict === 'tight') return 'Tight'
  return rough ? 'No crush risk found in this rough check' : 'No crush risk found'
}

/** A limit worked out from a rough drawing says so beside the number. */
export const limitLeavesOut = (blocked = false, entered = false) =>
  entered ? 'by the entrances you marked, with no other walls counted' : blocked ? 'with no walls or gates counted' : 'on open ground'
export const onOpenGround = (limit: string | null, blocked = false, entered = false) =>
  limit && limit !== 'checking' ? `${limit}, ${limitLeavesOut(blocked, entered)}` : limit

/** The two assumptions the safe number rests on most, said under it (B39): how big the place is and how long people stay. */
export function limitAssumes(layout: Layout): string {
  const pts = destination(layout)?.points ?? []
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  const square = pts.length === 4 && Math.round(Math.max(...xs) - Math.min(...xs)) === TARGET_SIZE_M && Math.round(Math.max(...ys) - Math.min(...ys)) === TARGET_SIZE_M
  const m2 = Math.round(area(pts) / 50) * 50
  return `Assumes ${square ? `a ${TARGET_SIZE_M} × ${TARGET_SIZE_M} m spot` : `the marked place, about ${m2.toLocaleString('en-IN')} m², is all open inside,`} and that each person stays ${DWELL_SEC / 60} minutes.`
}

/** "What to do" when the plan has no action of its own. It is about this check, not advice about the event. */
export const NOTHING_FOUND = 'Add the real walls, gates and any queue in the Full planner, and check again before relying on this.'

/** The plan's reason line calls a queue rate "our assumption"; here the person typed it. The example's is ours. */
export const theirFigure = (cause: string | null, example: boolean) =>
  cause && !example ? cause.replace('(our assumption)', '(your figure)') : cause

const shapeKey = (l: Layout) => {
  const r = (v: number) => Math.round(v * 10) / 10
  return JSON.stringify([
    l.origin.lat.toFixed(5),
    l.origin.lng.toFixed(5),
    l.elements.filter((e) => e.kind !== 'dropoff').map((e) => [e.id, e.points.map((p) => [r(p.x), r(p.y)])]),
  ])
}

/** True when opening `next` in the Expert view would throw away a different drawing the person made there. */
export function expertWouldReplace(saved: Layout | null, next: Layout): boolean {
  if (!saved || saved.elements.length === 0 || isExample(saved)) return false
  return shapeKey(saved) !== shapeKey(next)
}

/** The answer as a WhatsApp message: the verdict, the limit, what to do, and what was not counted. */
export function answerMessage(place: string, head: string, card: VerdictCard, actions: string[], skipped: string[], changes: string[] = []): string {
  return [
    `Crowd check for ${place}`,
    `${head}, ${card.crowd}.`,
    // A forwarded message must not lose the condition the verdict rests on.
    ...(changes.length ? [`Only if you do this: ${changes.join('; ')}.`] : []),
    ...(card.limit && card.limit !== 'checking' ? [`Holds safely: ${card.limit}.`] : []),
    ...(card.risk ? [`${card.risk.label}: ${card.risk.text}.`] : []),
    ...(actions.length ? ['', 'What to do:', ...actions.map((a, i) => `${i + 1}. ${a}`)] : []),
    ...(skipped.length ? ['', 'Not counted:', ...skipped.map((s) => `- ${s}`)] : []),
    '',
    'Made with MelaSafe. Flags risky spots. Does not certify an event as safe.',
  ].join('\n')
}

/** The line printed on the one-page plan, so paper does not read as a clean "safe" either. */
export function printNote(skipped: string[], changes: string[] = []): string {
  return [
    changes.length ? `Only if you do this: ${changes.join('; ')}.` : '',
    skipped.length ? `Quick check, not complete. Not counted: ${skipped.join(' ')}` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** What a check runs on, frozen at "Check". `changes`: what was taken from "Make it safer" (B35); `before` undoes the last one. */
export type Run = { layout: Layout; scenario: Scenario; example: boolean; changes: string[]; before?: Run }

/** The run with one fix made. The fix was tried with the map's buildings in the layout; the kept drawing has none (B30). */
export function withChange(run: Run, f: FixResult): Run {
  return {
    layout: withoutBuildings(f.layout),
    scenario: f.scenario ?? run.scenario,
    example: run.example,
    changes: [...run.changes, f.fix.description],
    before: run,
  }
}
