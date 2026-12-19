// B53: "If it gets crowded" on the On the day page: what each gate's alert says to the three groups, what the simulator said of that
// advice, and how to send it. No free text, and no live numbers: the organiser says there is a crowd, the app does not see one.
import { useEffect, useState } from 'react'
import type { EventPlan, Layout, Scenario, SimResult, Vec2 } from '../../shared/types'
import { ALERT_GROUPS, GROUP_LABELS, alertMessage, alertWords, checkLine } from '../alertText'
import { copyText } from '../copyText'
import { SENDING_PAGE, sendingLink, toldFor } from '../liveEvent'
import { whatsappUrl } from '../printText'
import { clockValue } from '../scenario'
import { useAlertCards, useLive } from '../useAlerts'
import { useShortLink } from '../useShortLink'
import { visitorLink, type VisitorPayload } from '../visitorLink'
import { visitorPayload } from '../visitorPayload'
import type { VisitorLang } from '../visitorText'

export function CrowdAlerts({
  layout,
  scenario,
  result,
  plan,
  language,
  onFocus,
}: {
  layout: Layout
  scenario: Scenario
  result: SimResult
  plan: EventPlan
  language: VisitorLang
  onFocus: (p: Vec2) => void
}) {
  const { cards, checking } = useAlertCards(layout, scenario, result, plan)
  const live = useLive(layout, cards !== null)
  const [made, setMade] = useState<{ payload: VisitorPayload; link: string; go: string | null } | null>(null)
  const [note, setNote] = useState('')
  const event = live?.state === 'on' ? live.event : undefined
  const key = live?.state === 'on' ? live.key : null

  useEffect(() => {
    if (!cards || live === null) return
    let on = true
    const told = toldFor(layout)
    void visitorPayload(layout, scenario, result, plan, { ...told, meetAt: told?.meetAt || undefined, alerts: cards, live: event })
      .then(async (payload) => {
        if (!payload) return
        const link = await visitorLink(location.origin, payload)
        const go = SENDING_PAGE && key ? await sendingLink(location.origin, payload, key) : null
        if (on) setMade({ payload, link, go })
      })
      .catch(() => on && setMade(null))
    return () => {
      on = false
    }
  }, [cards, live, layout, scenario, result, plan, event, key])

  // C26: the WhatsApp message carries the short link once it is ready.
  const shortLink = useShortLink(made?.link ?? null)
  if (result.frames.length === 0) return <p className="muted">The alerts are made from the check running on your device. They show here when that check is done.</p>
  if (cards === null) return <p>There is nothing to send for this run.</p>
  if (cards.length === 0) return <p>No gate gets packed in this run, so there is no alert to send.</p>

  const start = clockValue(scenario.startClock, 0)
  // The time in the message is the time it is sent, so the text is made at the tap.
  const send = (card: (typeof cards)[number] | 'clear') => {
    if (!made) return
    window.open(whatsappUrl(alertMessage(made.payload, card, Date.now(), shortLink ?? made.link, language)), '_blank', 'noopener')
  }
  async function copy() {
    if (!made?.go) return
    setNote((await copyText(made.go)) ? 'Sending link copied. Anyone who has it can send alerts, so keep it to yourself.' : 'Could not copy the link.')
  }

  return (
    <div className="rs-alerts">
      <p className="muted small">If a gate gets crowded on the day, send its alert. Each group of visitors gets its own instruction.</p>
      <p className="small">
        {!SENDING_PAGE
          ? 'Send on WhatsApp, then pick your visitor groups.'
          : live === null
          ? 'Connecting live alerts…'
          : live.state === 'on'
            ? 'Live alerts: on. Visitors with the page open can be told at once.'
            : live.state === 'off'
              ? 'Live alerts are not connected. Send the alert on WhatsApp.'
              : 'Could not reach live alerts. Send the alert on WhatsApp.'}
        {SENDING_PAGE && live?.state === 'on' && !key && ' The sending link is kept in the browser that first made the visitor link.'}
      </p>
      {made?.go && (
        <div className="row">
          <a className="btn btn-main" href={made.go} target="_blank" rel="noopener noreferrer">
            Open the sending page
          </a>
          <button type="button" className="btn" onClick={copy}>
            Copy my sending link (keep it private)
          </button>
        </div>
      )}
      {note && (
        <p className="muted small" aria-live="polite">
          {note}
        </p>
      )}
      {checking && <p className="muted small">Trying each alert’s advice in the simulator…</p>}
      <ol className="rs-alert-list">
        {cards.map((card) => {
          const words = alertWords(card, start, language)
          return (
            <li key={card.id} lang={language}>
              <button type="button" className="plan-item" onClick={() => onFocus(card.at)}>
                <strong>{words.head}</strong>
              </button>
              <dl>
                {ALERT_GROUPS.map((g) => (
                  <div key={g}>
                    <dt>{GROUP_LABELS[language][g]}</dt>
                    <dd>{words[g]}</dd>
                  </div>
                ))}
              </dl>
              {!checking && <p className="muted small">{checkLine(card, language)}</p>}
              {/* Not until the check is done: a way round that it finds unsafe must never go out. */}
              {!made?.go && (
                <button type="button" className="btn" disabled={!made || checking} onClick={() => send(card)}>
                  Send on WhatsApp
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {!made?.go && (
        <button type="button" className="btn" disabled={!made} onClick={() => send('clear')}>
          Send “all clear” on WhatsApp
        </button>
      )}
    </div>
  )
}
