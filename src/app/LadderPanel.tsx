import type { LadderStep } from '../shared/types'
import './ladder.css'
import { factorText, ladderSummary, minutesText } from './ladderText'
import { clockAt } from './scenario'

/** "If more come" (A29): the margin under the verdict. `ladder` is undefined while it is being worked out. */
export function LadderPanel({
  ladder,
  startClock,
  worst,
}: {
  ladder: LadderStep[] | undefined
  startClock: string | undefined
  /** The verdict's place, so both name the same worst spot (A33). */
  worst?: string
}) {
  if (!ladder)
    return (
      <p className="muted small" id="plan-more">
        Working out what happens if more people come…
      </p>
    )
  if (ladder.length === 0) return null
  // The line above names the first crush spot, so a row repeats the place only when it differs.
  const named = ladder.find((s) => s.crushRuns > 0)?.where
  return (
    <div className="ladder" id="plan-more">
      <h3>If more come</h3>
      <p className="small">{ladderSummary(ladder, startClock, worst)}</p>
      <table>
        <thead>
          <tr>
            <th>Crowd</th>
            <th>Crush runs</th>
            <th>Minutes</th>
            <th>Starts</th>
          </tr>
        </thead>
        <tbody>
          {ladder.map((s) => (
            <tr key={s.factor} className={s.crushRuns > 0 ? 'ladder-bad' : undefined}>
              <td>
                {factorText(s.factor)} ({s.people.toLocaleString('en-IN')})
              </td>
              <td>
                {s.crushRuns} of {s.runs}
              </td>
              <td>{minutesText(s.minutesAboveDanger)}</td>
              <td>
                {s.firstCrushAtMin === undefined
                  ? '–'
                  : `${clockAt(startClock, s.firstCrushAtMin)}${s.where && s.where !== named ? `, ${s.where}` : ''}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
