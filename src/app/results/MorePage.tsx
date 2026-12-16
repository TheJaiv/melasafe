import type { LadderStep } from '../../shared/types'
import { factorText, ladderSummary, minutesText, type Rung, rungOf, type SafeNumber } from '../ladderText'
import { clockAt } from '../scenario'

const WORD: Record<Rung, { word: string; tone: string }> = {
  crush: { word: 'Crush risk', tone: 'rs-worse' },
  over: { word: 'Over the safe number', tone: 'rs-small' },
  tight: { word: 'Tight', tone: 'rs-small' },
  fine: { word: 'Fine', tone: 'rs-safer' },
}

/** If more come (A29): the same place at 1, 1.5, 2 and 3 times the crowd, side by side. */
export function MorePage({ ladder, startClock, worst, tooBig, safe }: { ladder: LadderStep[] | undefined; startClock: string | undefined; worst: string; tooBig: boolean; safe?: SafeNumber }) {
  if (ladder && ladder.length === 0)
    return <p>{tooBig ? 'This crowd is too big to run again at 2 and 3 times the size in a browser.' : 'This check did not finish, so there is no answer for a bigger crowd.'}</p>
  return (
    <>
      <p className="rs-lead" aria-live="polite">
        {ladder ? ladderSummary(ladder, startClock, worst, safe) : 'Running the same place again with bigger crowds. This takes a minute or two.'}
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
              <p className={`rs-word ${WORD[rungOf(s, safe)].tone}`}>{WORD[rungOf(s, safe)].word}</p>
              {s.crushRuns === 0 && rungOf(s, safe) !== 'fine' && <p className="muted">No run had a full minute at crush risk.</p>}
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
