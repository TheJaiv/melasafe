// B52: "For visitors" on the Share page: the visitor link (A43) with its QR code, a WhatsApp text for the people who come, and an A4
// poster to put up. Made in the organiser's browser from the run on screen. The link is the whole page at first; a moment later it is a
// short one (C26), which keeps a copy of what the visitor page shows on our server, so the QR code is small and easy to scan.
import { useEffect, useMemo, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { EventPlan, Layout, Scenario, SimResult } from '../shared/types'
import { copyText } from './copyText'
import { qrPath } from './planQr'
import { useAlertCards, useLive } from './useAlerts'
import { whatsappUrl } from './printText'
import { isShortLink } from './shortLink'
import { useShortLink } from './useShortLink'
import { visitorLink, type VisitorPayload } from './visitorLink'
import { visitorPayload } from './visitorPayload'
import { visitorMessage, visitorTexts, type VisitorLang, type VisitorTexts } from './visitorText'

/** What the organiser types for visitors. Kept by the print pack, so it is still there after a visit to Papers. */
export interface VisitorFields {
  helpline: string
  wear: string
  /** A post id, or '' for the suggested one. */
  meetAt: string
}

export const NO_VISITOR_FIELDS: VisitorFields = { helpline: '', wear: '', meetAt: '' }

/** The payload and its link for the run on screen; typing waits a moment so every key does not remake the link. */
function useVisitor(layout: Layout, scenario: Scenario, result: SimResult, plan: EventPlan, date: string, fields: VisitorFields) {
  // B53: the link carries the alert cards, and the event visitors listen to when live alerts are set up.
  const { cards } = useAlertCards(layout, scenario, result, plan)
  const live = useLive(layout, cards !== null)
  const event = live?.state === 'on' ? live.event : undefined
  const [made, setMade] = useState<{ payload: VisitorPayload; link: string } | null | 'waiting'>('waiting')
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      visitorPayload(layout, scenario, result, plan, {
        date,
        helpline: fields.helpline,
        wear: fields.wear,
        meetAt: fields.meetAt || undefined,
        alerts: cards ?? undefined,
        live: event,
      })
        .then(async (payload) => {
          const link = payload ? await visitorLink(location.origin, payload) : null
          if (live) setMade(payload && link ? { payload, link } : null)
        })
        .catch(() => live && setMade(null))
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [layout, scenario, result, plan, date, fields.helpline, fields.wear, fields.meetAt, cards, event])
  return made
}

export function VisitorShare({
  layout,
  scenario,
  result,
  plan,
  date,
  dateText,
  language,
  fields,
  onFields,
}: {
  layout: Layout
  scenario: Scenario
  result: SimResult
  plan: EventPlan
  /** "2026-12-31", or '' */
  date: string
  /** The date as the papers write it, in `language`. */
  dateText: string
  language: VisitorLang
  fields: VisitorFields
  onFields: (f: VisitorFields) => void
}) {
  const made = useVisitor(layout, scenario, result, plan, date, fields)
  const [note, setNote] = useState('')
  const [poster, setPoster] = useState(false)
  const madeNow = made !== 'waiting' && made !== null ? made : null
  const link = useShortLink(madeNow?.link ?? null)
  const ready = useMemo(() => (madeNow ? { ...madeNow, link: link ?? madeNow.link } : null), [madeNow, link])
  const texts = useMemo(() => (ready ? visitorTexts(ready.payload, dateText, language) : null), [ready, dateText, language])
  const message = ready && texts ? visitorMessage(texts, ready.link, language) : ''
  const qr = useMemo(() => (ready ? qrPath(ready.link) : null), [ready])

  useEffect(() => {
    const done = () => {
      document.body.classList.remove('print-pack')
      setPoster(false)
    }
    window.addEventListener('afterprint', done)
    return () => window.removeEventListener('afterprint', done)
  }, [])

  // A demo shows its saved result first; the link comes from the run on this device, which has every minute (A43).
  if (result.frames.length === 0)
    return (
      <section>
        <h2 id="for-visitors">For visitors</h2>
        <p className="muted">The link for visitors is made from the check running on your device. It shows here when that check is done.</p>
      </section>
    )
  // Nothing honest to tell visitors: everyone leaves, or the app could not check.
  if (made === null) return null

  const posts = ready?.payload.posts ?? []
  const suggested = ready?.payload.meetAt && !fields.meetAt ? ready.payload.meetAt : ''
  const set = (f: Partial<VisitorFields>) => onFields({ ...fields, ...f })

  async function copy() {
    if (!ready) return
    setNote((await copyText(ready.link)) ? 'Visitor link copied.' : 'Could not copy the link.')
  }

  function print() {
    flushSync(() => setPoster(true))
    document.body.classList.add('print-pack')
    window.print()
  }

  return (
    <section className="vs">
      <h2 id="for-visitors">For visitors</h2>
      <p className="muted">One link for the people who come: when to come, the way in, parking, and where to meet if lost. A forecast from this plan, not live.</p>
      <div className="vs-fields">
        <label>
          Helpline number <span className="muted">(if you have one)</span>
          <input type="tel" value={fields.helpline} maxLength={20} onChange={(e) => set({ helpline: e.target.value })} />
        </label>
        <label>
          What volunteers wear <span className="muted">(if you know)</span>
          <input type="text" value={fields.wear} maxLength={40} placeholder="Orange caps" onChange={(e) => set({ wear: e.target.value })} />
        </label>
        {posts.length > 0 && (
          <label>
            Meeting point if someone is lost
            <select value={fields.meetAt || suggested} onChange={(e) => set({ meetAt: e.target.value })}>
              {posts.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id}
                  {v.name ? `, ${v.name}` : ''}
                  {v.id === ready?.payload.meetAt && !fields.meetAt ? ' (suggested)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!ready ? (
        <p className="muted small">Making the visitor link…</p>
      ) : (
        <>
          <div className="vs-link">
            {qr && (
              <svg className="vs-qr" viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code that opens the visitor page" shapeRendering="crispEdges">
                <path d={qr.d} />
              </svg>
            )}
            <div className="vs-actions">
              <button type="button" className="btn btn-main" onClick={print}>
                Print the poster
              </button>
              <a className="btn" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
                Send to visitors on WhatsApp
              </a>
              <button type="button" className="btn" onClick={copy}>
                Copy visitor link
              </button>
            </div>
          </div>
          <p className="muted small" aria-live="polite">
            {note ||
              (qr
                ? `The poster prints this QR code large. Visitors scan it; the page opens on their phone.${ready && isShortLink(ready.link) ? ' The link is short because a copy of what the page shows (no photo, no map picture) is kept on our server for a year; only people with the link can open it.' : ''}`
                : 'This plan is too big for a QR code: send the link instead.')}
          </p>
          <p className="rs-message" lang={language}>
            {message}
          </p>
        </>
      )}
      {poster && ready && texts && createPortal(<Poster texts={texts} qr={qr} lang={language} />, document.body)}
    </section>
  )
}

/** The A4 poster: the event, when to come, getting there, help, and the QR code large. Black on white, so it copies well. */
function Poster({ texts, qr, lang }: { texts: VisitorTexts; qr: { size: number; d: string } | null; lang: VisitorLang }) {
  const hi = lang === 'hi'
  return (
    <div className="print-root">
      <section className="pp-poster" lang={lang}>
        <h1>{texts.title}</h1>
        <p className="pp-poster-place">{texts.place}</p>
        <p className="pp-poster-when">{texts.when}</p>
        <h2>{hi ? 'कब आएँ' : 'When to come'}</h2>
        <ul>
          {texts.come.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {texts.there.length > 0 && (
          <>
            <h2>{hi ? 'कैसे पहुँचें' : 'Getting there'}</h2>
            <ul>
              {texts.there.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
        {texts.help.length > 0 && (
          <>
            <h2>{hi ? 'मदद' : 'If you need help'}</h2>
            <ul>
              {texts.help.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </>
        )}
        {qr && (
          <figure className="pp-poster-qr">
            <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code that opens the visitor page" shapeRendering="crispEdges">
              <path d={qr.d} />
            </svg>
            <figcaption>{hi ? 'नक्शा, समय और रास्ते के लिए स्कैन करें' : 'Scan for the map, the times and directions'}</figcaption>
          </figure>
        )}
        <p className="pp-poster-foot">
          {texts.note} {hi ? 'MelaSafe से बना।' : 'Made with MelaSafe.'}
        </p>
      </section>
    </div>
  )
}
