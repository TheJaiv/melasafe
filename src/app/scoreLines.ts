// Score card wording (pure, tested): each number with one plain line a committee member understands.
import { DENSITY_DANGER, type Metrics, type ScenarioMode } from '../shared/types'
import { peakText } from './numbersText'
import { formatClock } from './playback'
import { densityBand, type Band } from './scenario'

export const CAR_GAP_M = 6 // one queued car takes about 6 m of road

export type ScoreLine = { label: string; value: string; meaning: string; band?: Band }

const BAND_MEANING: Record<Band['key'], string> = {
  green: 'People can walk freely.',
  amber: 'Tight: people shuffle and bump into each other.',
  red: 'Crush risk: people can no longer move on their own.',
  darkred: 'Very dangerous: people are pressed together.',
}

export function scoreLines(m: Metrics, mode: ScenarioMode): ScoreLine[] {
  const band = densityBand(m.peakDensity)
  const cars = Math.round(m.maxJamLengthM / CAR_GAP_M)
  return [
    {
      label: 'Peak crowding',
      value: `${peakText(m.peakDensity)} people/m²`,
      meaning: `${BAND_MEANING[band.key]} Worst at ${formatClock(m.peakDensityAtSec)} into the run.`,
      band,
    },
    {
      label: 'Time at crush risk',
      value: `${Math.round(m.minutesAboveDanger)} min`,
      meaning:
        m.minutesAboveDanger > 0
          ? `How long at least one spot had ${DENSITY_DANGER} or more people per m².`
          : `No spot reached ${DENSITY_DANGER} people per m².`,
    },
    {
      label: 'Longest car queue',
      value: `${Math.round(m.maxJamLengthM)} m`,
      meaning: m.maxJamLengthM > 0 ? `Stopped cars in one line, about ${cars} cars.` : 'No queue of stopped cars.',
    },
    {
      label: 'Average car delay',
      value: `${(Math.round(m.avgCarDelayMin * 10) / 10).toFixed(1)} min`,
      meaning: 'Extra time a car loses to traffic near the venue.',
    },
    {
      label: 'Time to clear',
      value: `${Math.round(m.timeToClearMin)} min`,
      meaning: mode === 'exit-all' ? 'Until everyone has left the grounds.' : 'Until everyone has reached where they were going.',
    },
  ]
}

export const BAND_LEGEND = [
  { band: densityBand(0), range: 'under 3' },
  { band: densityBand(3), range: '3 to 5' },
  { band: densityBand(5), range: '5 to 7' },
  { band: densityBand(7), range: '7 or more' },
]
