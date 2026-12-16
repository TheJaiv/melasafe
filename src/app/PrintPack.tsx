import type { Map as MapLibreMap } from 'maplibre-gl'
import { isExitRun } from './firstScreens'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { EventPlan, Language, Layout, Metrics, SafetyPlan, Scenario, SignArrow, TrafficPlan, Vec2 } from '../shared/types'
import { AnnexurePage } from './Annexure'
import { dayLink, planPayload, type PlanPayload, type RoadsFrom } from './planLink'
import { cardQr } from './planQr'
import { PlanLinkBox, usePlanLink } from './PlanLinkBox'
import { annexureText, causeInHindi, verdictLineHindi, type AnnexureExtra } from './annexureText'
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

/** One paper you can take away: a small page, its name, what it is for, and its button. */
function Doc({ name, about, children }: { name: string; about: string; children: ReactNode }) {
  return (
    <section className="rs-doc">
      <svg viewBox="0 0 52 68" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M1 1h36l14 14v52H1z" />
        <path d="M37 1v14h14M10 26h32M10 35h32M10 44h32M10 53h20" />
      </svg>
      <h3>{name}</h3>
      <p>{about}</p>
      {children}
    </section>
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
  part,
  answer,
  guests = true,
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
  /** B47: the papers' language, from the results header's English / हिंदी switch. Only Hindi has its own papers. */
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
  /** Which results page this is on: the papers to print, or what to send. One element, so the date is asked once. */
  part: 'papers' | 'share'
  /** The result as a message, for the committee or the officer. */
  answer?: string
  /** False where the drawing never asked about gates and parking, which the guest message speaks of (a quick check). */
  guests?: boolean
}) {
  const [date, setDate] = useState(initialDate)
  const payload = planPayload(layout, scenario, roadsFrom, { date, planView: !realMap })
  const link = usePlanLink(payload)
  const dayQr = useMemo(() => (link ? cardQr(dayLink(link)) : null), [link])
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

  const paper: 'en' | 'hi' = language === 'hi' ? 'hi' : 'en'
  const dateText = formatEventDate(date, paper)
  const extra: AnnexureExtra = { ...annexureExtra, ...(quick && { quick: true }) }
  const message = guestMessage(plan, layout, scenario, safety, dateText, metrics, paper)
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
  const mockLine =
    paper === 'hi'
      ? 'नमूना योजना: इस रन से ऐप में बनी, सिमुलेटर से नहीं। जगहें और संख्याएँ मोटे तौर पर हैं।'
      : 'Mock plan: made in the app from this run, not by the simulator. Positions and numbers are rough.'

  return (
    <div className="print-pack-ui">
      {mock && <p className="muted small">This is a mock plan, so every printed page says so.</p>}
      {part === 'papers' && (
        <>
          <label className="rs-date">
            <span>Event date, printed on every paper</span>
            <input ref={dateBox} type="date" value={date} aria-invalid={needDate && !date} onChange={(e) => setDate(e.target.value)} />
            {needDate && !date && (
              <span role="alert" className="pp-need">
                Enter the date first, then fill in the letter.
              </span>
            )}
          </label>
          {checking && <p className="muted">Most papers open when the safe number is worked out. That takes about a minute.</p>}
          <h2>For the police or the officer</h2>
          <div className="rs-docs">
            <Doc name="Police permission letter" about="The application, filled in from this plan. You add your name and office.">
              <button type="button" className="btn btn-main" disabled={!metrics || checking} aria-expanded={letterOpen} onClick={toggleLetter}>
                {letterOpen ? 'Close the form' : 'Fill in the letter'}
              </button>
            </Doc>
            <Doc name="Crowd report (annexure)" about="The findings for the officer, with a QR code that opens this plan.">
              <button type="button" className="btn" disabled={busy || !metrics || checking} onClick={() => print('annexure')}>
                {busy ? 'Getting the map…' : 'Print'}
              </button>
            </Doc>
          </div>
          {letterOpen && metrics && (
            <LetterForm applicant={applicant} onChange={setApplicant} language={language} disabled={checking} onPrint={() => print('letter')} />
          )}
          <h2>For your team on the day</h2>
          <div className="rs-docs">
            <Doc name="One-page plan" about="The map, who stands where, and what happens when.">
              <button type="button" className="btn" disabled={busy || checking} onClick={() => print('plan')}>
                {busy ? 'Getting the map…' : 'Print'}
              </button>
            </Doc>
            <Doc name="Banners" about={plan.signs.length ? `${plan.signs.length} big arrow signs, one to a page.` : 'None needed in this plan.'}>
              <button type="button" className="btn" disabled={plan.signs.length === 0} onClick={() => print('banners')}>
                Print
              </button>
            </Doc>
            <Doc name="Volunteer cards" about={plan.posts.length ? `${plan.posts.length} cards: where to stand, what to do, until when.` : 'None needed in this plan.'}>
              <button type="button" className="btn" disabled={plan.posts.length === 0 || checking} onClick={() => print('cards')}>
                Print
              </button>
            </Doc>
            {traffic && (
              <Doc name="Traffic advisory" about="Roads to avoid and where to park, as police publish it.">
                <button type="button" className="btn" onClick={() => print('traffic')}>
                  Print
                </button>
              </Doc>
            )}
          </div>
        </>
      )}

      {part === 'share' && (
        <div className="rs-sends">
          {/* Everyone-leaves runs and back-tests have no guests to invite (B23). */}
          {guests && !isExitRun(scenario) && !backtest && (
            <section>
              <h2 id="guest-message">Message for guests</h2>
              <p className="rs-message">{message}</p>
              <div className="row">
                <a className="btn btn-main" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
                <button type="button" className="btn" onClick={copy}>
                  Copy
                </button>
              </div>
              <p className="muted small" aria-live="polite">
                {note || 'WhatsApp opens with the message ready. You pick who gets it.'}
              </p>
            </section>
          )}
          {answer && !backtest && (
            <section>
              <h2>The result, for your committee or the officer</h2>
              <p className="rs-message">{answer}</p>
              <div className="row">
                <a className="btn" href={whatsappUrl(answer)} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </div>
            </section>
          )}
          <section>
            <PlanLinkBox link={link} payload={payload} onOpen={onOpenPlan} />
          </section>
        </div>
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
                language={paper}
              />
            )}
            {view === 'annexure' && metrics && (
              <AnnexurePage
                text={annexureText(plan, layout, scenario, metrics, nearestLabel(layout, peakAt), paper, dateText, extra)}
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
                text={permissionLetterText(plan, layout, scenario, metrics, nearestLabel(layout, peakAt), paper, dateText, extra, applicant)}
                language={language}
                mockLine={mock ? mockLine : ''}
              />
            )}
            {view === 'traffic' && traffic && (
              <TrafficAdvisoryPage text={traffic.text} plan={traffic.plan} layout={layout} scenario={scenario} mock={traffic.mock} />
            )}
            {view === 'banners' &&
              bannerPages(plan, layout, safety, paper).map((b) => (
                <BannerSheet key={b.id} banner={b} lang={paper} mock={mock} />
              ))}
            {view === 'cards' && (
              <section className="pp-page pp-cards-page">
                <h1 lang={paper}>{paper === 'hi' ? 'स्वयंसेवक कार्ड' : 'Volunteer cards'}</h1>
                <p className="pp-when">
                  {venue}. {whenText}.
                </p>
                {mock && <p className="pp-mock">{mockLine}</p>}
                <div className="pp-cards">
                  {volunteerCards(plan, layout, scenario, safety, paper).map((c) => (
                    <div className="pp-card" key={c.id}>
                      {/* B44: opens this plan's day page on a phone, where the card can be read aloud. Same code on every card. */}
                      {dayQr && (
                        <figure className="pp-card-qr">
                          <svg viewBox={`0 0 ${dayQr.size} ${dayQr.size}`} role="img" aria-label="QR code that opens the day page" shapeRendering="crispEdges">
                            <path d={dayQr.d} />
                          </svg>
                          <figcaption lang={paper}>{paper === 'hi' ? 'स्कैन करें और सुनें' : 'Scan to hear it read aloud'}</figcaption>
                        </figure>
                      )}
                      <p className="pp-card-id" lang={paper}>
                        {c.id} <span>{paper === 'hi' ? `${c.people} ${c.people === 1 ? 'व्यक्ति' : 'लोग'}` : c.people === 1 ? '1 person' : `${c.people} people`}</span>
                      </p>
                      <p lang={paper}>
                        {paper === 'hi' ? (
                          <>
                            <strong>जगह:</strong> {c.place} के पास
                          </>
                        ) : (
                          <>
                            <strong>Place:</strong> near {c.place}
                          </>
                        )}
                      </p>
                      <p lang={paper}>
                        <strong>{paper === 'hi' ? 'काम:' : 'Duty:'}</strong> {c.duty}
                      </p>
                      {c.window && (
                        <p lang={paper}>
                          <strong>{paper === 'hi' ? 'समय:' : 'Time:'}</strong> {c.window}
                        </p>
                      )}
                      {c.stop && (
                        <div className="pp-card-stop" lang={paper}>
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
  language = 'en',
}: {
  language?: 'en' | 'hi'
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
  const hi = language === 'hi'
  const lists = planLists(plan, layout, scenario, quick ? (hi ? 'त्वरित जाँच में नहीं निकाला गया।' : 'Not worked out in the quick check.') : undefined, language)
  const near = nearestLabel(layout, peakAt)
  const verdict = hi ? verdictLineHindi(plan, scenario, near, quick) : verdictLine(plan, scenario, near, false, quick)
  const limit = plan.limitBecause && (hi ? `सीमा किससे तय होती है: ${causeInHindi(plan.limitBecause)}` : `What sets the limit: ${plan.limitBecause}`)
  const crowd = plan.crowdNote && (hi ? `भीड़: ${causeInHindi(plan.crowdNote)}` : `The crowd: ${plan.crowdNote}`)
  // /check prints what it did not count above the verdict, through CSS (simple.css, `data-check-note`): it takes room too.
  const checkNote = document.body.dataset.checkNote
  const mapMm = mapHeightMm(lists, verdict, [mockLine, checkNote, limit, crowd].filter((t): t is string => !!t))
  const sections: [string, string[]][] = [
    [hi ? 'पार्किंग' : 'Parking', lists.parking],
    [hi ? 'बैनर' : 'Banners', lists.banners],
    [hi ? 'बैरिकेड' : 'Barricades', lists.barricades],
    [hi ? 'स्वयंसेवक' : 'Volunteers', lists.volunteers],
    [hi ? 'समय-सारिणी' : 'Timeline', lists.timeline],
  ]
  return (
    <section className="pp-page pp-plan" lang={language}>
      <h1>{scenario.name}</h1>
      <p className="pp-venue">{layout.name}</p>
      <p className="pp-when">
        <strong>{hi ? 'तिथि और शुरू होने का समय:' : 'Date and start time:'}</strong> {when}
      </p>
      {mockLine && <p className="pp-mock">{mockLine}</p>}
      <p className="pp-verdict">{verdict}</p>
      {limit && <p className="pp-because">{limit}</p>}
      {crowd && <p className="pp-because">{crowd}</p>}
      {mapImage ? (
        <figure className="pp-map" style={{ '--pp-map-h': `${mapMm}mm` } as CSSProperties}>
          <img src={mapImage} alt={`Map of ${layout.name} with the plan marked`} />
          {realMap && <figcaption>{hi ? 'नक्शे का डेटा' : 'Map data'}: OpenStreetMap contributors, OpenFreeMap.</figcaption>}
        </figure>
      ) : (
        <p className="pp-nomap">{hi ? 'इस डिवाइस पर नक्शे की तस्वीर नहीं बन सकी।' : 'The map picture could not be made on this device.'}</p>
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
      <p className="pp-foot">
        {hi ? 'MelaSafe से बना। जोखिम वाली जगहें दिखाता है। किसी कार्यक्रम को सुरक्षित प्रमाणित नहीं करता।' : 'Made with MelaSafe. Flags risky spots. Does not certify an event as safe.'}
      </p>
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
      {lang === 'hi' ? (
        <p className="pp-banner-foot" lang="hi">
          {banner.id}, {banner.audience === 'drive' ? 'गाड़ियों' : 'पैदल लोगों'} के लिए, इसे {banner.place} के पास लगाएँ
          {mock ? '। नमूना योजना: जगहें मोटे तौर पर हैं।' : ''}
        </p>
      ) : (
        <p className="pp-banner-foot">
          {banner.id}, for {banner.audience === 'drive' ? 'cars' : 'people on foot'}, put it near {banner.place}
          {mock ? '. Mock plan: positions are rough.' : ''}
        </p>
      )}
    </section>
  )
}
