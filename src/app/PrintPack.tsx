import type { Map as MapLibreMap } from 'maplibre-gl'
import { isExitRun } from './firstScreens'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { EventPlan, Language, Layout, Metrics, SafetyPlan, Scenario, SignArrow, TrafficPlan, Vec2 } from '../shared/types'
import { AnnexurePage } from './Annexure'
import { planPayload, type PlanPayload, type RoadsFrom } from './planLink'
import { PlanLinkBox, usePlanLink } from './PlanLinkBox'
import { annexureText, type AnnexureExtra } from './annexureText'
import { LetterForm, PermissionLetterPage } from './PermissionLetter'
import { EMPTY_APPLICANT, permissionLetterText, type Applicant } from './permissionLetterText'
import { nearestLabel, verdictLine } from './eventPlanView'
import { useMap } from './MapView'
import { captureMapImage } from './printMap'
import {
  bannerPages,
  eventStart,
  formatEventDate,
  guestMessage,
  mapHeightMm,
  mapPins,
  planLists,
  volunteerCards,
  whatsappUrl,
  type BannerPage,
} from './printText'
import './printPack.css'
import { TrafficAdvisoryPage } from './TrafficPanel'

type View = 'plan' | 'banners' | 'cards' | 'traffic' | 'annexure' | 'letter'

// The main map, for the picture on the printed plan. MapGrab sits inside <MapView> and registers it.
let mainMap: MapLibreMap | null = null

/** Put inside <MapView>: lets the print pack take a picture of the main map. Draws nothing. */
export function MapGrab() {
  const map = useMap()
  useEffect(() => {
    mainMap = map
    return () => {
      if (mainMap === map) mainMap = null
    }
  }, [map])
  return null
}

const ARROW_SHAPE: Record<SignArrow, { box: string; points: string }> = {
  straight: { box: '0 0 120 240', points: '60,0 120,90 80,90 80,240 40,240 40,90 0,90' },
  left: { box: '0 0 240 120', points: '0,60 90,0 90,40 240,40 240,80 90,80 90,120' },
  right: { box: '0 0 240 120', points: '240,60 150,0 150,40 0,40 0,80 150,80 150,120' },
}
const ARROW_NAME: Record<SignArrow, string> = { straight: 'Arrow: straight on', left: 'Arrow: turn left', right: 'Arrow: turn right' }

/** A block arrow as the person walking or driving up to the banner sees it: up, left or right. */
function ArrowSvg({ arrow }: { arrow: SignArrow }) {
  const a = ARROW_SHAPE[arrow]
  return (
    <svg className="pp-arrow" viewBox={a.box} role="img" aria-label={ARROW_NAME[arrow]}>
      <polygon points={a.points} fill="#000" />
    </svg>
  )
}

/** Print and share: the one-page plan, banners, volunteer cards, and the message for guests. Nothing is sent automatically. */
export function PrintPack({
  plan,
  mock,
  checking,
  layout,
  scenario,
  peakAt,
  safety,
  realMap,
  traffic,
  metrics,
  language = 'en',
  roadsFrom = 'tiles',
  initialDate = '',
  onOpenPlan,
  annexureExtra,
  backtest = false,
  quick,
}: {
  plan: EventPlan
  mock: boolean
  /** The safe limit is still being worked out. */
  checking: boolean
  layout: Layout
  scenario: Scenario
  peakAt: Vec2
  /** The written safety plan for this run, if there is one: its texts are used for the message, banners and cards. */
  safety: SafetyPlan | null
  /** The real map is showing (not the plain plan view), so the picture carries the map credit. */
  realMap: boolean
  /** The traffic plan for this run and its advisory text (B21), for the "Traffic advisory" page. */
  traffic?: { plan: TrafficPlan; mock: boolean; text: string }
  /** The base run's numbers, for the permission annexure (B22). */
  metrics?: Metrics
  /** Language of the annexure: the one picked for the safety plan. */
  language?: Language
  /** Where an opened plan link gets its roads (B24): this demo's own, or the map tiles. */
  roadsFrom?: RoadsFrom
  /** The event date from an opened plan link. */
  initialDate?: string
  /** Open a plan file (B24). */
  onOpenPlan?: (p: PlanPayload) => void
  /** The fix checked in full and the ambulance run, for the annexure's recommendation (D06). */
  annexureExtra?: AnnexureExtra
  /** A back-test demo (C16): a past disaster has no guests to invite, so no guest message and no WhatsApp share. */
  backtest?: boolean
  /** The quick check's headline (/check, B39). Paper then uses it instead of "Safe for ...", and recommends nothing. */
  quick?: string
}) {
  const [date, setDate] = useState(initialDate)
  const payload = planPayload(layout, scenario, roadsFrom, { date, planView: !realMap })
  const link = usePlanLink(payload)
  const [view, setView] = useState<View | null>(null)
  const [mapImage, setMapImage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  // C17: the organiser's details for the police letter live here only: not saved, not sent, not in the plan link.
  const [letterOpen, setLetterOpen] = useState(false)
  const [applicant, setApplicant] = useState<Applicant>(EMPTY_APPLICANT)
  // The letter asks the police for permission on a day, so it wants the date before its form opens.
  const [needDate, setNeedDate] = useState(false)
  const dateBox = useRef<HTMLInputElement>(null)

  const dateText = formatEventDate(date)
  const extra: AnnexureExtra = { ...annexureExtra, ...(quick && { quick: true }) }
  const message = guestMessage(plan, layout, scenario, safety, dateText, metrics)
  const whenText = `${dateText || '____________'}, ${eventStart(scenario)}`

  // The browser says when the print dialog is closed: put the app back.
  useEffect(() => {
    const done = () => {
      document.body.classList.remove('print-pack')
      setView(null)
    }
    window.addEventListener('afterprint', done)
    return () => {
      window.removeEventListener('afterprint', done)
      document.body.classList.remove('print-pack')
    }
  }, [])

  async function print(v: View) {
    setNote('')
    let image: string | null = null
    if (v === 'plan' || v === 'annexure') {
      setBusy(true)
      try {
        image = mainMap ? await captureMapImage(mainMap, layout, mapPins(plan, layout)) : null
        if (image) await Object.assign(new Image(), { src: image }).decode() // ready before the print dialog opens
      } catch {
        // no picture: the plan still prints, without the map
      }
      setBusy(false)
    }
    setMapImage(image)
    flushSync(() => setView(v))
    document.body.classList.add('print-pack')
    window.print()
  }

  function toggleLetter() {
    if (letterOpen) return setLetterOpen(false)
    if (!date) {
      setNeedDate(true)
      dateBox.current?.focus()
      return
    }
    setLetterOpen(true)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      setNote('Message copied. Paste it into WhatsApp or any other app.')
    } catch {
      // not a secure page, or the browser said no: older way
      const box = document.createElement('textarea')
      box.value = message
      box.style.position = 'fixed'
      box.style.opacity = '0'
      document.body.appendChild(box)
      box.select()
      const ok = document.execCommand('copy')
      box.remove()
      setNote(ok ? 'Message copied. Paste it into WhatsApp or any other app.' : 'Could not copy. Select the message above and copy it.')
    }
  }

  const venue = `${scenario.name}, ${layout.name}`
  const mockLine = 'Mock plan: made in the app from this run, not by the simulator. Positions and numbers are rough.'

  return (
    <div className="print-pack-ui">
      <h3 className="plan-section" id="print-share">
        Print and share
      </h3>
      {mock && <p className="muted small">This is a mock plan, so every printed page says so.</p>}
      <label className="pp-date small">
        Event date, printed on the plan and in the message
        <input
          ref={dateBox}
          type="date"
          value={date}
          aria-invalid={needDate && !date}
          onChange={(e) => setDate(e.target.value)}
        />
        {needDate && !date && (
          <span role="alert" className="pp-need">
            Enter the event date first, then press Permission letter again.
          </span>
        )}
      </label>
      <div className="pp-grid">
        <button type="button" className="btn btn-main pp-wide" disabled={busy || checking} onClick={() => print('plan')}>
          {busy ? 'Getting the map…' : 'Print the one-page plan'}
        </button>
        <button type="button" className="btn" disabled={plan.signs.length === 0} onClick={() => print('banners')}>
          Banners
        </button>
        <button type="button" className="btn" disabled={plan.posts.length === 0 || checking} onClick={() => print('cards')}>
          Volunteer cards
        </button>
        <button type="button" className="btn" disabled={busy || !metrics || checking} onClick={() => print('annexure')}>
          Permission annexure
        </button>
        <button type="button" className="btn" disabled={!metrics || checking} aria-expanded={letterOpen} onClick={toggleLetter}>
          Permission letter
        </button>
        {traffic && (
          <button type="button" className="btn" onClick={() => print('traffic')}>
            Traffic advisory
          </button>
        )}
      </div>
      {letterOpen && metrics && (
        <LetterForm applicant={applicant} onChange={setApplicant} language={language} disabled={checking} onPrint={() => print('letter')} />
      )}
      {onOpenPlan && <PlanLinkBox link={link} payload={payload} onOpen={onOpenPlan} />}
      {checking && <p className="muted small">The one-page plan prints when the check of how many people it holds is done.</p>}
      {!safety && (
        <p className="muted small">Banners and cards use the plan’s own words. For Hindi, write the safety plan below in Hindi first.</p>
      )}

      {/* Everyone-leaves runs and back-tests have no guests to invite (B23). */}
      {!isExitRun(scenario) && !backtest && (
        <>
      <h3 className="plan-section" id="guest-message">Message for guests</h3>
      <p className="editor-box small pp-message">{message}</p>
      <div className="row pp-actions">
        <button type="button" className="btn" onClick={copy}>
          Copy message for guests
        </button>
        <a className="btn" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp
        </a>
      </div>
      <p className="muted small" aria-live="polite">
        {note || 'WhatsApp opens with the message ready. You pick who gets it; nothing is sent for you.'}
      </p>
        </>
      )}

      {view &&
        createPortal(
          <div className="print-root" data-view={view}>
            {view === 'plan' && (
              <PlanPage
                plan={plan}
                layout={layout}
                scenario={scenario}
                peakAt={peakAt}
                when={whenText}
                mapImage={mapImage}
                realMap={realMap}
                mockLine={mock ? mockLine : ''}
                quick={quick}
              />
            )}
            {view === 'annexure' && metrics && (
              <AnnexurePage
                text={annexureText(plan, layout, scenario, metrics, nearestLabel(layout, peakAt), language, dateText, extra)}
                venue={venue}
                when={whenText}
                mockLine={mock ? mockLine : ''}
                language={language}
                link={link}
                mapImage={mapImage}
                realMap={realMap}
                mapAlt={`Map of ${layout.name} with the plan marked`}
              />
            )}
            {view === 'letter' && metrics && (
              <PermissionLetterPage
                text={permissionLetterText(plan, layout, scenario, metrics, nearestLabel(layout, peakAt), language, dateText, extra, applicant)}
                language={language}
                mockLine={mock ? mockLine : ''}
              />
            )}
            {view === 'traffic' && traffic && (
              <TrafficAdvisoryPage text={traffic.text} plan={traffic.plan} layout={layout} scenario={scenario} mock={traffic.mock} />
            )}
            {view === 'banners' &&
              bannerPages(plan, layout, safety).map((b) => (
                <BannerSheet key={b.id} banner={b} lang={safety?.language ?? 'en'} mock={mock} />
              ))}
            {view === 'cards' && (
              <section className="pp-page pp-cards-page">
                <h1>Volunteer cards</h1>
                <p className="pp-when">
                  {venue}. {whenText}.
                </p>
                {mock && <p className="pp-mock">{mockLine}</p>}
                <div className="pp-cards">
                  {volunteerCards(plan, layout, scenario, safety).map((c) => (
                    <div className="pp-card" key={c.id}>
                      <p className="pp-card-id">
                        {c.id} <span>{c.people === 1 ? '1 person' : `${c.people} people`}</span>
                      </p>
                      <p>
                        <strong>Place:</strong> near {c.place}
                      </p>
                      <p lang={safety?.language}>
                        <strong>Duty:</strong> {c.duty}
                      </p>
                      {c.window && (
                        <p>
                          <strong>Time:</strong> {c.window}
                        </p>
                      )}
                      {c.stop && (
                        <div className="pp-card-stop" lang={safety?.language}>
                          <p>{c.stop.rule}</p>
                          {c.stop.lines.map((line) => (
                            <p className="pp-tally" key={line}>
                              {line} <span />
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}

function PlanPage({
  plan,
  layout,
  scenario,
  peakAt,
  when,
  mapImage,
  realMap,
  mockLine,
  quick,
}: {
  plan: EventPlan
  layout: Layout
  scenario: Scenario
  peakAt: Vec2
  when: string
  mapImage: string | null
  realMap: boolean
  mockLine: string
  quick?: string
}) {
  const lists = planLists(plan, layout, scenario, quick && 'Not worked out in the quick check.')
  const verdict = verdictLine(plan, scenario, nearestLabel(layout, peakAt), false, quick)
  const limit = plan.limitBecause && `What sets the limit: ${plan.limitBecause}`
  const crowd = plan.crowdNote && `The crowd: ${plan.crowdNote}`
  // /check prints what it did not count above the verdict, through CSS (simple.css, `data-check-note`): it takes room too.
  const checkNote = document.body.dataset.checkNote
  const mapMm = mapHeightMm(lists, verdict, [mockLine, checkNote, limit, crowd].filter((t): t is string => !!t))
  const sections: [string, string[]][] = [
    ['Parking', lists.parking],
    ['Banners', lists.banners],
    ['Barricades', lists.barricades],
    ['Volunteers', lists.volunteers],
    ['Timeline', lists.timeline],
  ]
  return (
    <section className="pp-page pp-plan">
      <h1>{scenario.name}</h1>
      <p className="pp-venue">{layout.name}</p>
      <p className="pp-when">
        <strong>Date and start time:</strong> {when}
      </p>
      {mockLine && <p className="pp-mock">{mockLine}</p>}
      <p className="pp-verdict">{verdict}</p>
      {limit && <p className="pp-because">{limit}</p>}
      {crowd && <p className="pp-because">{crowd}</p>}
      {mapImage ? (
        <figure className="pp-map" style={{ '--pp-map-h': `${mapMm}mm` } as CSSProperties}>
          <img src={mapImage} alt={`Map of ${layout.name} with the plan marked`} />
          {realMap && <figcaption>Map data: OpenStreetMap contributors, OpenFreeMap.</figcaption>}
        </figure>
      ) : (
        <p className="pp-nomap">The map picture could not be made on this device.</p>
      )}
      <div className="pp-lists">
        {sections.map(([title, lines]) => (
          <div className="pp-list" key={title}>
            <h2>{title}</h2>
            <ul>
              {lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="pp-foot">Made with MelaSafe. Flags risky spots. Does not certify an event as safe.</p>
    </section>
  )
}

function BannerSheet({ banner, lang, mock }: { banner: BannerPage; lang: string; mock: boolean }) {
  return (
    <section className="pp-page pp-banner" data-arrow={banner.arrow} data-sign={banner.id}>
      <ArrowSvg arrow={banner.arrow} />
      <p className="pp-banner-text" lang={lang}>
        {banner.text}
      </p>
      {banner.english && <p className="pp-banner-en">{banner.english}</p>}
      <p className="pp-banner-foot">
        {banner.id}, for {banner.audience === 'drive' ? 'cars' : 'people on foot'}, put it near {banner.place}
        {mock ? '. Mock plan: positions are rough.' : ''}
      </p>
    </section>
  )
}
