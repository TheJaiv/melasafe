import type { LadderStep } from '../../shared/types'
import { factorText, ladderSummary, minutesText } from '../ladderText'
import { clockAt } from '../scenario'

/** If more come (A29): the same place at 1, 1.5, 2 and 3 times the crowd, side by side. */
export function MorePage({ ladder, startClock, worst, tooBig }: { ladder: LadderStep[] | undefined; startClock: string | undefined; worst: string; tooBig: boolean }) {
  if (ladder && ladder.length === 0)
    return <p>{tooBig ? 'This crowd is too big to run again at 2 and 3 times the size in a browser.' : 'This check did not finish, so there is no answer for a bigger crowd.'}</p>
  return (
    <>
      <p className="rs-lead" aria-live="polite">
        {ladder ? ladderSummary(ladder, startClock, worst) : 'Running the same place again with bigger crowds. This takes a minute or two.'}
      </p>
      <ol className="rs-ladder">
        {(ladder ?? [1, 1.5, 2, 3]).map((s) =>
          typeof s === 'number' ? (
            <li key={s} className="rs-ladder-wait">
              <p className="rs-ladder-factor">{factorText(s)}</p>
              <p className="muted">Working…</p>
            </li>
          ) : (
            <li key={s.factor}>
              <p className="rs-ladder-factor">{factorText(s.factor)}</p>
              <p>{s.people.toLocaleString('en-IN')} people</p>
              <p className={s.crushRuns > 0 ? 'rs-word rs-worse' : 'rs-word rs-safer'}>{s.crushRuns > 0 ? 'Crush risk' : 'Fine'}</p>
              {s.crushRuns > 0 && (
                <dl>
                  <dt>In</dt>
                  <dd>
                    {s.crushRuns} of {s.runs} runs
                  </dd>
                  <dt>For</dt>
                  <dd>{minutesText(s.minutesAboveDanger)} min</dd>
                  {s.firstCrushAtMin !== undefined && (
                    <>
                      <dt>From</dt>
                      <dd>{clockAt(startClock, s.firstCrushAtMin)}</dd>
                    </>
                  )}
                  {s.where && (
                    <>
                      <dt>Near</dt>
                      <dd>{s.where}</dd>
                    </>
                  )}
                </dl>
              )}
            </li>
          ),
        )}
      </ol>
    </>
  )
}
