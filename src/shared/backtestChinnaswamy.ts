// Back-test 2: the crowd crush outside M. Chinnaswamy Stadium, Bengaluru, on 4 June 2025 (RCB victory event).
// APPROXIMATE RECONSTRUCTION, not a replay of the day. Built and run by scripts/backtest-chinnaswamy (method, inputs and
// every assumption: docs/backtest-chinnaswamy.md). These are the numbers those scripts printed on the engine at the commit
// that added this file; each setup is 3 runs (seeds 2025 to 2027, crowd 40,000 then +20% then -20%). The runs take about a
// minute each with 40,000 people, so they are not part of `npm run check`.

/** Gates where the model had someone at 5 people/m^2 or more, within 25 m, for at least a minute (others had none). */
import type { Scenario } from './types'

/** The demo's day (the "ticket checks" setup): 40,000 people from 14:00 to 17:00, most between about 15:12 and 15:48. Every value is
 * an ASSUMPTION from the brief, not a count. The gates in src/demos/chinnaswamy.layout.json let 30 people a minute through each. */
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
  setups: {
    allOpen: {
      label: 'every gate open at full speed (82 people a minute per metre, 3 m gates)',
      minutesAtCrushAnywhere: [46, 78] as [number, number],
      gates: [
      { gate: 'G1', crushRuns: 3, runs: 3, minutes: [43.5, 74], from: '15:20' },
      { gate: 'G9', crushRuns: 3, runs: 3, minutes: [40.5, 59], from: '15:17' },
      ] as ChinnaswamyGateRow[],
    },
    slowChecks: {
      label: 'every gate open, but ticket and QR checks let 30 people a minute through each (ASSUMED)',
      minutesAtCrushAnywhere: [200, 203] as [number, number],
      gates: [
      { gate: 'G1', crushRuns: 3, runs: 3, minutes: [200.5, 202], from: '14:09' },
      { gate: 'G2', crushRuns: 3, runs: 3, minutes: [109, 123], from: '15:28' },
      { gate: 'G3', crushRuns: 2, runs: 3, minutes: [0, 94.5], from: '15:44' },
      { gate: 'G7', crushRuns: 3, runs: 3, minutes: [21.5, 111.5], from: '15:33' },
      { gate: 'G8', crushRuns: 3, runs: 3, minutes: [121.5, 131], from: '15:20' },
      { gate: 'G9', crushRuns: 3, runs: 3, minutes: [191, 203.5], from: '14:07' },
      { gate: 'G17', crushRuns: 2, runs: 3, minutes: [0, 44], from: '15:18' },
      { gate: 'G21', crushRuns: 3, runs: 3, minutes: [133.5, 134], from: '15:17' },
      ] as ChinnaswamyGateRow[],
    },
    threeOpen: {
      label: "only Gates 2, 7 and 18 open (reports say three opened, not which; the brief's ASSUMED choice)",
      minutesAtCrushAnywhere: [81, 133] as [number, number],
      gates: [
      { gate: 'G1', crushRuns: 3, runs: 3, minutes: [60.5, 124], from: '15:23' },
      { gate: 'G2', crushRuns: 3, runs: 3, minutes: [80, 133], from: '15:18' },
      { gate: 'G3', crushRuns: 3, runs: 3, minutes: [36.5, 107.5], from: '15:29' },
      { gate: 'G7', crushRuns: 3, runs: 3, minutes: [41, 70], from: '15:17' },
      { gate: 'G8', crushRuns: 3, runs: 3, minutes: [29.5, 64], from: '15:20' },
      { gate: 'G9', crushRuns: 1, runs: 3, minutes: [0, 25.5], from: '15:40' },
      ] as ChinnaswamyGateRow[],
    },
  },
}
