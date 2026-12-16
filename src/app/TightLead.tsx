import type { Metrics } from '../shared/types'
import { tightCauses } from './tight'

/** "Make it safer" on a plan that is only Tight (B48): what it is short of, since no crush is there to fix. */
export function TightLead({ metrics, overflowCars }: { metrics: Metrics; overflowCars: number }) {
  if (metrics.minutesAboveDanger >= 1) return null
  const causes = tightCauses(metrics, overflowCars)
  if (causes.length === 0) return null
  const cars = overflowCars.toLocaleString('en-IN')
  return (
    <>
      {causes.includes('crush') && <p className="rs-lead">Crush risk lasts under a minute in this run. These changes may take it away.</p>}
      {causes.includes('crowded') && (
        <p className="rs-lead">
          No crush risk in this run, but the fullest spot reaches {metrics.peakDensity.toFixed(1)} people per m². Under 3 is comfortable.
        </p>
      )}
      {causes.includes('cars') && (
        <p className="rs-lead">
          Short of parking for {cars} {overflowCars === 1 ? 'car' : 'cars'}: find that much more parking nearby, or ask guests to share cars or come by auto.
        </p>
      )}
      {causes.includes('queue') && <p className="rs-lead">Cars queue for about {Math.round(metrics.maxJamLengthM / 10) * 10} m at the worst. A drop-off further from the gate, or fewer cars, shortens it.</p>}
    </>
  )
}
