// C16: the back-test cards show what was reported next to what the model says, in three lines, instead of a guest
// message for a disaster reconstruction. Every number comes from the result objects the back-test tests and /validation use.
import { elphinstoneReported, elphinstoneResults } from '../shared/backtest'
import { chinnaswamyBacktest } from '../shared/backtestChinnaswamy'

export interface ReportedVsModel {
  reported: string
  model: string
  /** How far to trust it. */
  trust: string
}

const range = ([a, b]: number[]) => `${a} to ${b}`
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const gateNo = (g: string) => g.replace(/G/g, '')

/** Ways to choose k of n. */
function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  let c = 1
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i
  return c
}

/** The chance that `flagged` gates picked at random from `mapped` hit `hits` or more of the `named` ones. */
export function chanceOfHits(mapped: number, named: number, flagged: number, hits: number): number {
  let p = 0
  for (let k = hits; k <= Math.min(named, flagged); k++) p += (choose(named, k) * choose(mapped - named, flagged - k)) / choose(mapped, flagged)
  return p
}

/** The Chinnaswamy lines, from `chinnaswamyBacktest` (the demo's day is its "ticket checks" setup). */
export function chinnaswamyLines(): ReportedVsModel {
  const b = chinnaswamyBacktest
  const deaths = Object.values(b.reported.deathsByGate).reduce((a, d) => a + d, 0)
  const deathGates = Object.keys(b.reported.deathsByGate).map((g) => gateNo(g).replace('-', ' to '))
  const onMap = (g: string) => {
    const n = Number(g)
    return Number.isInteger(n) && ((n >= 1 && n <= 9) || (n >= 17 && n <= 21))
  }
  // Gates the reports name (deaths or crushing) that are on the gate map the model used.
  const named = [...new Set([...Object.keys(b.reported.deathsByGate).map(gateNo).filter(onMap), ...b.reported.crushNamedAtGates.filter(onMap)])]
  const flagged = b.setups.slowChecks.gates.filter((g) => g.crushRuns > 0).map((g) => gateNo(g.gate))
  const hits = flagged.filter((g) => named.includes(g))
  const extra = flagged.filter((g) => !named.includes(g))
  const missed = named.filter((g) => !flagged.includes(g)).sort((x, y) => Number(x) - Number(y))
  const chance = chanceOfHits(b.mappedGates, named.length, flagged.length, hits.length)
  return {
    reported: `Reported: ${deaths} people died, at Gates ${list(deathGates)}, between ${b.reported.time.replace(' to ', ' and ')}.`,
    model: `Model: it flags Gates ${list(hits)}, which reports name, and misses ${missed.length > 1 ? 'Gates' : 'Gate'} ${list(missed)}; it also flags Gates ${list(extra)}.`,
    trust: `It flags ${flagged.length} of the ${b.mappedGates} gates, so some hits are by chance: ${flagged.length} gates picked at random hit ${hits.length} or more named ones about ${Math.round(chance * 100)}% of the time.`,
  }
}

/** The three lines for a back-test demo, or null for any other demo. */
export function reportedVsModel(demoId: string): ReportedVsModel | null {
  const r = elphinstoneResults
  const reported = `Reported: a crush on ${elphinstoneReported.place}, ${elphinstoneReported.time}; 22 or 23 people died.`
  switch (demoId) {
    case 'backtest-elphinstone':
      return {
        reported,
        model: `Model: crush risk on ${r.asItHappened.worst} in ${r.asItHappened.crushRuns} of ${r.asItHappened.runs} runs, for ${range(r.asItHappened.minutesAtCrushRisk)} minutes.`,
        trust: `An approximate rebuild: the crowd (${r.crowd.toLocaleString('en-IN')}) and the timing are assumptions, and nothing was tuned to match the day.`,
      }
    case 'backtest-elphinstone-wider':
      return {
        reported,
        model: `Model, with ${r.withPrecautions.precaution}: crush risk in ${r.withPrecautions.crushRuns} of ${r.withPrecautions.runs} runs, for ${range(r.withPrecautions.minutesAtCrushRisk)} minutes, worst on ${r.withPrecautions.worst}.`,
        trust: 'A what-if on an approximate rebuild: the model suggests the risk might have been lower, not gone.',
      }
    case 'backtest-elphinstone-held':
      return {
        reported,
        model: `Model, with wider stairs and people held on the platforms: a minute or more at crush risk in ${r.heldWider.crushRuns} of ${r.heldWider.runs} runs (brief moments only, ${range(r.heldWider.minutesAtCrushRisk)} minutes in all).`,
        trust: 'A what-if on an approximate rebuild: the model suggests the risk might have been lower.',
      }
    case 'backtest-chinnaswamy':
      return chinnaswamyLines()
    default:
      return null
  }
}
