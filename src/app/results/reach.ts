// B45: a run that most people never got into tested nothing, so it gives no verdict (pure, tested).
import { expectedPeople } from '../../sim/safeLimit'
import type { Layout, Scenario, SimResult } from '../../shared/types'

/** More than this share of the people with no way through: no verdict. */
export const NO_VERDICT_SHARE = 0.05
/** From this share on, the line stands right under the verdict. */
export const SAY_SO_SHARE = 0.01

// The engine counts them only in this sentence (`warningsFor` in src/sim/engine.ts; engine.test.ts holds its wording).
// People still outside a full place are not in it: they had a way, and no room. That is a result.
const NO_WAY = /^(\d+) people had no way through/
export const isNoWayLine = (warning: string) => NO_WAY.test(warning)

export interface Reach {
  stuck: number
  people: number
  /** `none`: no verdict. `some`: a verdict, with the line under it. `all`: nothing to say. */
  level: 'none' | 'some' | 'all'
}

export function reachOf(result: Pick<SimResult, 'warnings'>, scenario: Scenario): Reach {
  const people = expectedPeople(scenario)
  const counted = Number(result.warnings?.map((w) => NO_WAY.exec(w)?.[1]).find(Boolean) ?? 0)
  const stuck = Math.min(counted, people)
  const share = people > 0 ? stuck / people : 0
  return { stuck, people, level: share > NO_VERDICT_SHARE ? 'none' : share >= SAY_SO_SHARE ? 'some' : 'all' }
}

const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** Every gate lets people in and none lets them out, so people who came are the ones with no way through. */
export function entryOnly(layout: Pick<Layout, 'elements'>): boolean {
  const gates = layout.elements.filter((e) => e.kind === 'gate')
  return gates.length > 0 && gates.every((g) => g.role === 'entry')
}

/** What stands in the verdict's place. `open`: the place is already open ground, so the way in is not its edge. `noExit`: see `entryOnly`. */
export function noVerdictText({ stuck, people }: Reach, mode: Scenario['mode'], open = false, noExit = false): { head: string; why: string; todo: string; cell: string } {
  const who = stuck > people / 2 ? 'most people' : 'too many people'
  const why = `${n(stuck)} of ${n(people)} people had no way through, so this run says nothing about the crowd.`
  if (mode === 'exit-all' || noExit)
    return { head: `Could not check: ${who} cannot get out`, why, todo: 'Set a gate to “Exit only” or “In and out”, or open a wall between the crowd and the way out.', cell: 'Needs a way out' }
  return {
    head: `Could not check: ${who} cannot reach the place`,
    why,
    todo: open
      ? 'Move where people come from to a spot they can walk from.'
      : 'Move the entrance to an edge people can walk to, or mark it as open ground.',
    cell: 'Needs a way in',
  }
}

/** The line under a verdict that leaves some people out. */
export const leftOutText = ({ stuck, people }: Reach) =>
  `${n(stuck)} of ${n(people)} people had no way through, so this result leaves them out. Check that walls and gates leave a path in and out.`
