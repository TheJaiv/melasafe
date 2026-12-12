// Scenario presets and checks for the Scenario and Run steps (pure, tested).
import { exampleEveningRush } from '../shared/examples'
import { DENSITY_AMBER, DENSITY_CRITICAL, DENSITY_DANGER, type Metrics, type Scenario } from '../shared/types'

/** New plans let people switch to a free gate (A36); the demos and back-tests keep the scenarios they were measured with. */
export const PRESETS: { label: string; hint: string; scenario: Scenario }[] = [
  {
    label: 'Steady arrivals',
    hint: 'People arrive spread over two hours.',
    scenario: {
      name: 'Steady arrivals',
      mode: 'normal',
      walkers: 1500,
      cars: 150,
      twoWheelers: 250,
      peoplePerCar: 3,
      arrivalStartMin: 0,
      arrivalEndMin: 120,
      durationMin: 150,
      seed: 42,
      spreadToFreeGates: true,
    },
  },
  {
    label: 'Sudden rush',
    hint: 'Everyone comes in one hour, like the evening aarti.',
    scenario: { ...exampleEveningRush, name: 'Sudden rush', spreadToFreeGates: true },
  },
  {
    label: 'Everyone leaves',
    hint: 'The event ends and the whole crowd heads for the exits at once.',
    scenario: {
      name: 'Everyone leaves',
      mode: 'exit-all',
      walkers: 2500,
      cars: 300,
      twoWheelers: 400,
      peoplePerCar: 3,
      arrivalStartMin: 0,
      arrivalEndMin: 0,
      durationMin: 60,
      seed: 42,
      spreadToFreeGates: true, // used once people arrive again; an everyone-leaves run does not need it
    },
  },
]

const MAX_COUNT = 200_000
const MAX_MIN = 24 * 60

function count(n: number, max = MAX_COUNT): number {
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0
}

/** Make typed-in values safe: whole, non-negative counts; arrivals inside the run. */
export function normalizeScenario(s: Scenario): Scenario {
  const arrivalStartMin = count(s.arrivalStartMin, MAX_MIN)
  const arrivalEndMin = Math.max(arrivalStartMin, count(s.arrivalEndMin, MAX_MIN))
  return {
    ...s,
    walkers: count(s.walkers),
    cars: count(s.cars),
    twoWheelers: count(s.twoWheelers),
    peoplePerCar: Math.max(1, count(s.peoplePerCar, 20)),
    arrivalStartMin,
    arrivalEndMin,
    durationMin: Math.max(arrivalEndMin, 1, count(s.durationMin, MAX_MIN)),
    seed: count(s.seed, 2 ** 31 - 1),
    startClock: parseClock(s.startClock) === null ? undefined : formatHHMM(parseClock(s.startClock)!),
  }
}

export const DEFAULT_START = '18:00'

/** The "HH:MM" a time input shows for `atMin` minutes after the start. */
export function clockValue(startClock: string | undefined, atMin: number): string {
  const start = parseClock(startClock) ?? parseClock(DEFAULT_START)!
  return formatHHMM((((start + Math.round(atMin)) % 1440) + 1440) % 1440)
}

/** Minutes from the start to a time typed as "HH:MM"; a time more than 12 hours on is read as before the start, so 0. */
export function minutesFromStart(startClock: string | undefined, value: string): number | null {
  const at = parseClock(value)
  if (at === null) return null
  const diff = (at - (parseClock(startClock) ?? parseClock(DEFAULT_START)!) + 1440) % 1440
  return diff > 720 ? 0 : diff
}

/** "19:05" -> minutes after midnight, or null if it is not a 24-hour HH:MM. */
function parseClock(v: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v?.trim() ?? '')
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}

const formatHHMM = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`

/** Clock time `atMin` minutes after the start, e.g. clockAt('19:00', 40) is "7:40 PM". No start time means 6 PM. */
export function clockAt(startClock: string | undefined, atMin: number): string {
  const start = parseClock(startClock) ?? parseClock(DEFAULT_START)!
  const t = (((start + Math.round(atMin)) % 1440) + 1440) % 1440
  const h = Math.floor(t / 60)
  const m = t % 60
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

/** True only for the exact numbers `mockSimulate` returns (src/sim/mock.ts). The app runs the real simulator now, so this
 * should never be true; it checks every figure, so a real run that happens to hit 6 and 400 is not called mock. */
export function isMockMetrics(m: Metrics): boolean {
  return (
    m.peakDensity === 6 &&
    m.maxJamLengthM === 400 &&
    m.peakDensityAtSec === 2400 &&
    m.minutesAboveDanger === 12 &&
    m.avgCarDelayMin === 9 &&
    m.timeToClearMin === 75
  )
}

export type Band = { key: 'green' | 'amber' | 'red' | 'darkred'; label: string; color: string }

export function densityBand(d: number): Band {
  if (d >= DENSITY_CRITICAL) return { key: 'darkred', label: 'very dangerous', color: '#7a0010' }
  if (d >= DENSITY_DANGER) return { key: 'red', label: 'crush risk', color: '#d0021b' }
  if (d >= DENSITY_AMBER) return { key: 'amber', label: 'crowded', color: '#e8a400' }
  return { key: 'green', label: 'comfortable', color: '#2e8540' }
}
