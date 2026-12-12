import type { EventPlan, Layout, Metrics, Scenario, Vec2 } from '../shared/types'
import { afterPeople, limitText, nearestLabel, nextActions, verdictCard } from './eventPlanView'
import { HowWeKnow } from './HowWeKnow'
import { LadderPanel } from './LadderPanel'
import { areaArithmetic, arrivalArithmetic, assumptions, crushArithmetic, gateArithmetic, parkingArithmetic, peopleArithmetic, queueArithmetic } from './numbersText'
import { clockAt } from './scenario'

const centre = (pts: Vec2[]): Vec2 => ({
  x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
  y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
})
const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const ARROW = { straight: 'straight on', left: 'turn left', right: 'turn right' }

/** The answer first: verdict and safe limit, then parking, banners, barricades, volunteers and the timeline. */
export function EventPlanPanel({
  plan,
  mock,
  checking,
  layout,
  scenario,
  peakAt,
  metrics,
  onFocus,
  onMakeSafer,
  onEditAssumptions,
}: {
  plan: EventPlan
  mock: boolean
  checking: boolean
  layout: Layout
  scenario: Scenario
  peakAt: Vec2
  /** The run's numbers, for "How we got this" (B19). */
  metrics: Metrics
  onFocus: (p: Vec2) => void
  onMakeSafer: () => void
  onEditAssumptions: () => void
}) {
  const assumed = assumptions(layout, scenario)
  const card = verdictCard(plan, scenario, nearestLabel(layout, peakAt), checking)
  const actions = nextActions(plan, scenario)
  const at = (min: number) => clockAt(scenario.startClock, min)
  const item = (key: string, p: Vec2 | undefined, label: string, body: string) => (
    <li key={key}>
      <button type="button" className="plan-item" onClick={() => p && onFocus(p)} disabled={!p}>
        <span className="plan-id">{label}</span> <span>{body}</span>
      </button>
    </li>
  )

  return (
    <div className="event-plan">
      {mock && (
        <p className="mock-label small">
          <strong>Mock plan:</strong> made in the app from this run until the simulator writes the real plan. Positions and numbers are
          rough.
        </p>
      )}
      <div className={`verdict-card verdict-${plan.verdict === 'safe' ? 'safer' : plan.verdict === 'tight' ? 'small' : 'worse'}`}>
        <p className="verdict-head">
          <strong className="verdict-word">{card.word}</strong> {card.crowd}
        </p>
        <dl>
          {card.limit && (
            <>
              <dt>Holds safely</dt>
              <dd aria-live="polite">
                {card.limit === 'checking' ? (
                  <>
                    Working it out…
                    <span className="progress progress-busy" role="progressbar" aria-label="Working out the safe limit">
                      <span className="progress-bar" />
                    </span>
                  </>
                ) : (
                  <strong>{card.limit}</strong>
                )}
              </dd>
            </>
          )}
          {card.risk && (
            <>
              <dt>{card.risk.label}</dt>
              <dd>{card.risk.text}</dd>
            </>
          )}
          {card.cause && (
            <>
              <dt>Main cause</dt>
              <dd>{card.cause}</dd>
            </>
          )}
        </dl>
        {card.parking && <p className="small">{card.parking}</p>}
      </div>
      {actions.length > 0 && (
        <>
          <h3>What to do now</h3>
          <ol className="plan-actions">
            {actions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </>
      )}
      <div className="row">
        {plan.verdict !== 'safe' && (
          <button type="button" className="btn btn-main" onClick={onMakeSafer}>
            Make it safer
          </button>
        )}
        <a className="btn btn-link" href="#print-share">
          Print and share
        </a>
      </div>
      <HowWeKnow
        lines={[
          ...(plan.limitBecause ? [`What sets the limit: ${plan.limitBecause}`] : []),
          `People: ${peopleArithmetic(scenario)}.`,
          ...[arrivalArithmetic(scenario)].filter((l): l is string => l !== null),
          ...gateArithmetic(layout),
          ...queueArithmetic(layout, scenario),
          ...areaArithmetic(layout),
          crushArithmetic(metrics),
          ...(limitText(plan) ? [`Holds about ${limitText(plan)}${afterPeople(scenario)}: the largest crowd with no spot at crush risk, found by rerunning with smaller and larger crowds and three different random crowds.`] : []),
        ]}
        range={plan.range}
        assumptions={assumed}
        onEditAssumptions={onEditAssumptions}
      />
      <LadderPanel ladder={plan.ladder} startClock={scenario.startClock} />

      <h3>Parking</h3>
      {plan.parking.length === 0 ? (
        <p className="muted small">No parking drawn.</p>
      ) : (
        <ol className="plan-list">
          {plan.parking.map((lot, i) => {
            const e = layout.elements.find((x) => x.id === lot.lotId)
            const full = lot.fullAtMin !== undefined ? `, full at ${at(lot.fullAtMin)}` : ''
            return item(
              lot.lotId,
              e?.points.length ? centre(e.points) : undefined,
              `P${i + 1}`,
              `${lot.label}: ${n(lot.carsParked)} of ${n(lot.capacity)} cars${full}`,
            )
          })}
        </ol>
      )}
      {plan.overflowCars > 0 && (
        <p className="small plan-warn">
          {n(plan.overflowCars)} cars will not fit: ask guests to share cars or come by auto, or find more parking nearby.
        </p>
      )}
      {plan.parking.length > 0 && (
        <HowWeKnow
          lines={[
            ...parkingArithmetic(scenario, layout),
            `In this run ${n(plan.overflowCars)} ${plan.overflowCars === 1 ? 'vehicle' : 'vehicles'} found every space taken; each lot fills nearest first, from the road the car comes in on.`,
          ]}
          showRange={false}
          assumptions={assumed.filter((a) => a.label !== 'Arrival window' && !a.label.endsWith('let in'))}
          onEditAssumptions={onEditAssumptions}
        />
      )}

      <h3>Banners</h3>
      {plan.signs.length === 0 ? (
        <p className="muted small">None needed.</p>
      ) : (
        <ol className="plan-list">
          {plan.signs.map((s) =>
            item(s.id, s.p, s.id, `“${s.label}”, arrow ${ARROW[s.arrow]}, for people ${s.audience === 'drive' ? 'driving' : 'walking'} in`),
          )}
        </ol>
      )}

      <h3>Barricades</h3>
      {plan.barricades.length === 0 ? (
        <p className="muted small">None needed.</p>
      ) : (
        <ol className="plan-list">
          {plan.barricades.map((b) => item(b.id, b.points.length ? centre(b.points) : undefined, b.id, b.reason))}
        </ol>
      )}

      <h3>Volunteers</h3>
      {plan.posts.length === 0 ? (
        <p className="muted small">None needed.</p>
      ) : (
        <>
          <p className="muted small">{n(plan.posts.reduce((a, v) => a + v.people, 0))} people in all.</p>
          <ol className="plan-list">
            {plan.posts.map((v) => item(v.id, v.p, v.id, `${v.people} ${v.people === 1 ? 'person' : 'people'}: ${v.duty}`))}
          </ol>
        </>
      )}

      <h3>Timeline</h3>
      <ol className="plan-list plan-timeline">
        {plan.timeline.map((t, i) => (
          <li key={i}>
            <span className="plan-time">
              {at(t.atMin)}
              {t.untilMin !== undefined ? ` to ${at(t.untilMin)}` : ''}
            </span>{' '}
            {t.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
