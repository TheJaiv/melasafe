// Back-test 2: the crowd crush outside M. Chinnaswamy Stadium, Bengaluru, on 4 June 2025 (RCB victory event).
// APPROXIMATE RECONSTRUCTION, not a replay of the day. Built and run by scripts/backtest-chinnaswamy (method, inputs and
// every assumption: docs/backtest-chinnaswamy.md). These are the numbers those scripts printed on the engine at the commit
// that last changed them (task C18); each setup is 3 runs (seeds 2025 to 2027, crowd 40,000 then +20% then -20%). The runs take one to three
// minutes each with 40,000 people, so they are not part of `npm run check`.

/** Gates where the model had someone at 5 people/m^2 or more, within 25 m, for at least a minute (others had none). */
import type { Scenario } from './types'

/** The demo's day (the "ticket checks" setup): 40,000 people from 14:00 to 17:00, most between about 15:12 and 15:48. Every value is
 * an ASSUMPTION, not a count. The gates in src/demos/chinnaswamy.layout.json let 30 people a minute through each, the stadium there
 * takes 35,000, and the arrival points carry their shares. */
export const chinnaswamyDay: Scenario = {
  name: 'RCB victory event, 4 June 2025 (reconstruction)',
  mode: 'rush',
  walkers: 40000,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 1,
  arrivalStartMin: 0,
  arrivalEndMin: 180,
  durationMin: 210,
  seed: 2025,
  startClock: '14:00',
  spreadToFreeGates: true,
}

export interface ChinnaswamyGateRow {
  gate: string
  crushRuns: number
  runs: number
  /** Minutes at crush density near this gate, lowest and highest run. */
  minutes: [number, number]
  /** Earliest clock time it starts in any run. */
  from: string
}

export const chinnaswamyBacktest = {
  crowd: 40000, // ASSUMED: people reaching the gates between 14:00 and 17:00 (the brief's baseline)
  mappedGates: 14, // G1 to G9 on Queen's Road, G17 to G21 on Link Road; 2A and 10 to 16 are not on the gate map used
  reported: {
    deathsByGate: { G1: 1, G6: 2, G7: 4, 'G17-G21': 4 },
    crushNamedAtGates: ['2', '2A', '6', '7', '15', '17', '18', '21'],
    time: '15:30 to 17:30',
  },
  /** The first run's ticket-checks result: nearest gate only, 30% of people from the Vidhana Soudha side, no limit inside. Kept so the
   * change shows. */
  before: { flagged: ['G1', 'G2', 'G3', 'G7', 'G8', 'G9', 'G17', 'G21'] },
  /** The reported crowd, 2 and 3 lakh people (C18): 3 runs each, the crowd not varied. `blockedMin` counts minutes with any 10 m stretch blocked; `longestM` is the longest length blocked at once,
   * of the 190 m of Queen's Road and 230 m of Link Road between their first and last gates. `fullAt` is the earliest run. */
  roadM: { queens: 190, link: 230 },
  reportedCrowd: [
    { setup: 'slowChecks', people: 200000, fullAt: '15:54', outside: 165000, gatesAtCrush: 14, queens: { blockedMin: [131, 132], longestM: 190 }, link: { blockedMin: [201, 205], longestM: 10 } },
    { setup: 'slowChecks', people: 300000, fullAt: '15:53', outside: 265000, gatesAtCrush: 14, queens: { blockedMin: [152, 156], longestM: 190 }, link: { blockedMin: [203, 205], longestM: 10 } },
    { setup: 'threeOpen', people: 200000, fullAt: '15:20', outside: 165000, gatesAtCrush: 14, queens: { blockedMin: [129, 132], longestM: 190 }, link: { blockedMin: [139, 144], longestM: 230 } },
    { setup: 'threeOpen', people: 300000, fullAt: '15:15', outside: 265000, gatesAtCrush: 14, queens: { blockedMin: [170, 173], longestM: 190 }, link: { blockedMin: [178, 181], longestM: 230 } },
  ] as {
    setup: 'slowChecks' | 'threeOpen'
    people: number
    fullAt: string
    outside: number
    gatesAtCrush: number
    queens: { blockedMin: [number, number]; longestM: number }
    link: { blockedMin: [number, number]; longestM: number }
  }[],
  setups: {
    allOpen: {
      label: 'every gate open at full speed (82 people a minute per metre, 3 m gates)',
      minutesAtCrushAnywhere: [40, 134] as [number, number],
      /** Minutes a 10 m stretch of the road was at crush density across its whole width, lowest and highest run. */
      blockedMin: { queens: [0, 0] as [number, number], link: [2.5, 110.5] as [number, number] },
      gates: [
      { gate: 'G1', crushRuns: 2, runs: 3, minutes: [0, 115], from: '15:35' },
      { gate: 'G2', crushRuns: 2, runs: 3, minutes: [0, 102], from: '15:38' },
      { gate: 'G3', crushRuns: 2, runs: 3, minutes: [0, 96], from: '15:55' },
      { gate: 'G4', crushRuns: 2, runs: 3, minutes: [0, 90], from: '16:01' },
      { gate: 'G5', crushRuns: 2, runs: 3, minutes: [0, 89], from: '16:02' },
      { gate: 'G6', crushRuns: 2, runs: 3, minutes: [0, 85.5], from: '16:05' },
      { gate: 'G7', crushRuns: 2, runs: 3, minutes: [0, 99], from: '15:33' },
      { gate: 'G8', crushRuns: 3, runs: 3, minutes: [3.5, 129.5], from: '15:18' },
      { gate: 'G9', crushRuns: 3, runs: 3, minutes: [35.5, 134], from: '15:17' },
      { gate: 'G17', crushRuns: 2, runs: 3, minutes: [0, 90.5], from: '15:58' },
      { gate: 'G19', crushRuns: 2, runs: 3, minutes: [0, 94.5], from: '15:56' },
      { gate: 'G20', crushRuns: 2, runs: 3, minutes: [0, 95.5], from: '15:55' },
      { gate: 'G21', crushRuns: 3, runs: 3, minutes: [37, 133.5], from: '15:17' },
      ] as ChinnaswamyGateRow[],
    },
    slowChecks: {
      label: 'every gate open, but ticket and QR checks let 30 people a minute through each (ASSUMED)',
      minutesAtCrushAnywhere: [189, 205] as [number, number],
      /** Minutes a 10 m stretch of the road was at crush density across its whole width, lowest and highest run. */
      blockedMin: { queens: [0, 0] as [number, number], link: [109, 182.5] as [number, number] },
      gates: [
      { gate: 'G1', crushRuns: 3, runs: 3, minutes: [77, 173.5], from: '14:37' },
      { gate: 'G2', crushRuns: 3, runs: 3, minutes: [67.5, 134], from: '15:17' },
      { gate: 'G3', crushRuns: 3, runs: 3, minutes: [65, 128], from: '15:23' },
      { gate: 'G4', crushRuns: 3, runs: 3, minutes: [66, 126], from: '15:25' },
      { gate: 'G5', crushRuns: 3, runs: 3, minutes: [62.5, 127], from: '15:24' },
      { gate: 'G6', crushRuns: 3, runs: 3, minutes: [66, 128], from: '15:23' },
      { gate: 'G7', crushRuns: 3, runs: 3, minutes: [108.5, 132], from: '15:18' },
      { gate: 'G8', crushRuns: 3, runs: 3, minutes: [110.5, 198], from: '14:11' },
      { gate: 'G9', crushRuns: 3, runs: 3, minutes: [177, 205], from: '14:06' },
      { gate: 'G17', crushRuns: 2, runs: 3, minutes: [0, 106], from: '15:18' },
      { gate: 'G19', crushRuns: 2, runs: 3, minutes: [0, 45], from: '16:46' },
      { gate: 'G20', crushRuns: 3, runs: 3, minutes: [18, 76.5], from: '14:59' },
      { gate: 'G21', crushRuns: 3, runs: 3, minutes: [180, 204], from: '14:07' },
      ] as ChinnaswamyGateRow[],
    },
    threeOpen: {
      label: "only Gates 2, 7 and 18 open (reports say three opened, not which; the brief's ASSUMED choice)",
      minutesAtCrushAnywhere: [57, 133] as [number, number],
      /** Minutes a 10 m stretch of the road was at crush density across its whole width, lowest and highest run. */
      blockedMin: { queens: [0, 40] as [number, number], link: [0, 103] as [number, number] },
      gates: [
      { gate: 'G1', crushRuns: 3, runs: 3, minutes: [5, 102], from: '15:21' },
      { gate: 'G2', crushRuns: 3, runs: 3, minutes: [46.5, 132.5], from: '15:18' },
      { gate: 'G3', crushRuns: 3, runs: 3, minutes: [19.5, 125.5], from: '15:24' },
      { gate: 'G7', crushRuns: 3, runs: 3, minutes: [57, 133.5], from: '15:17' },
      { gate: 'G8', crushRuns: 3, runs: 3, minutes: [48, 132.5], from: '15:18' },
      { gate: 'G9', crushRuns: 2, runs: 3, minutes: [0, 17.5], from: '15:29' },
      { gate: 'G17', crushRuns: 1, runs: 3, minutes: [0, 4], from: '15:51' },
      { gate: 'G18', crushRuns: 3, runs: 3, minutes: [10, 122], from: '15:29' },
      { gate: 'G19', crushRuns: 2, runs: 3, minutes: [0, 34.5], from: '15:33' },
      { gate: 'G20', crushRuns: 1, runs: 3, minutes: [0, 11.5], from: '15:37' },
      ] as ChinnaswamyGateRow[],
    },
  },
}
