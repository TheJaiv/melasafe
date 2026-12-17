import { useEffect, useRef, useState, type ReactNode } from 'react'
import { expectedPeople } from '../../sim'
import type { Layout, Metrics, Scenario, SimResult, Vec2 } from '../../shared/types'
import { DarkSwitch } from '../DarkSwitch'
import { afterPeople, crushWindow, limitPace, limitText, nearestLabel, verdictCard } from '../eventPlanView'
import { HowWeKnow } from '../HowWeKnow'
import { Mark } from '../Mark'
import { areaArithmetic, arrivalArithmetic, assumptions, crushArithmetic, gateArithmetic, parkingArithmetic, peopleArithmetic, queueArithmetic } from '../numbersText'
import { clockAt } from '../scenario'
import { scoreLines } from '../scoreLines'
import { CrowdMap } from '../simple/CrowdMap'
import { Stopped } from '../Stopped'
import { tightReason } from '../tight'
import { isMapBuilding } from '../tileBuildings'
import { BROWSER_CHECKS_MAX_PEOPLE, type useEventPlan } from '../useEventPlan'
import { DayPage } from './DayPage'
import { VOLUNTEERS_HASH } from '../planLink'
import { dayFinding, moreFinding, PAGES, type ResultsPage, saferFinding, safeNumber, shortCause } from './findings'
import { MorePage } from './MorePage'
import { entryOnly, leftOutText, noVerdictText, reachOf } from './reach'
import { ResultsMap } from './ResultsMap'
import './results.css'

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const pageOf = (hash: string): ResultsPage => (hash === VOLUNTEERS_HASH ? 'day' : (PAGES.find((p) => p.id === hash.slice(1))?.id ?? 'result'))

/** The page in the address (#papers), so Back goes to the last page and not off the results. Nothing is run again. */
function useResultsPage(): [ResultsPage, (p: ResultsPage) => void] {
  const [page, setPage] = useState<ResultsPage>(() => pageOf(location.hash))
  useEffect(() => {
    const back = () => setPage(pageOf(location.hash))
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('popstate', back)
      if (location.hash && PAGES.some((p) => `#${p.id}` === location.hash)) history.replaceState(history.state, '', location.pathname + location.search)
    }
  }, [])
  return [
    page,
    (p) => {
      if (p === page) return
      history.pushState(history.state, '', p === 'result' ? location.pathname + location.search : `#${p}`)
      setPage(p)
      window.scrollTo({ top: 0 })
    },
  ]
}

/** Everything a run gives, one job to a page, with every page named in the strip at the top and what it found. Both the Quick check
 * and the Full planner end here. */
export function Results({
  layout,
  runLayout,
  scenario,
  result,
  event,
  head,
  tone,
  limitNote,
  assumes,
  cause,
  changes,
  notCounted = [],
  notCountedShort = '',
  warnings,
  waiting,
  onFixWay,
  saved,
  still,
  safer,
  compare,
  checked,
  pack,
  written,
  shareMore,
  reported,
  nothingToDo,
  noBuildings = false,
  estimate = false,
  edit,
  links,
  map = {},
  onEditAssumptions,
  language = 'en',
  onLanguage,
}: {
  /** B47: the papers' language (letter, annexure, plan, cards, banners, WhatsApp), from one switch in the header. */
  language?: 'en' | 'hi'
  onLanguage?: (l: 'en' | 'hi') => void
  /** The organiser's own drawing, shown on the map and printed. */
  layout: Layout
  /** What the run walked on: the drawing with the map's buildings. */
  runLayout: Layout
  scenario: Scenario
  result: SimResult | null
  event: ReturnType<typeof useEventPlan>
  /** The verdict in two or three words, as this screen may say it (the quick check says less). */
  head: string
  tone: 'worse' | 'small' | 'safer'
  /** What the safe number leaves out, and what it assumes, for How we know. */
  limitNote?: string
  assumes?: string
  cause: string | null
  changes?: ReactNode
  /** What the check left out: in full on How we know, in a few words under the result. */
  notCounted?: string[]
  notCountedShort?: string
  warnings?: ReactNode
  /** Shown in place of the verdict until there is a run. */
  waiting: ReactNode
  /** The way back when people could not get in (B45): the button's words, and where it goes. */
  onFixWay: { label: string; go: () => void }
  /** A demo's saved result (B46): the line that says so, and the picture that stands in until the live run can move the crowd. */
  saved?: ReactNode
  still?: ReactNode
  safer: ReactNode
  /** Before and after side by side, once a change was checked. */
  compare?: ReactNode
  checked?: { before: Metrics; after: Metrics } | null
  /** The print pack: the same element on both pages, so the event date is asked once. */
  pack: (part: 'papers' | 'share') => ReactNode
  /** The safety plan written out in Hindi or English. */
  written?: ReactNode
  shareMore?: ReactNode
  /** A back-test's reported facts beside the model's. */
  reported?: ReactNode
  nothingToDo: string
  /** The map's buildings did not load, so the crowd picture must say so. */
  noBuildings?: boolean
  /** The example's crowd is ours, not the organiser's. */
  estimate?: boolean
  edit: ReactNode
  links?: ReactNode
  map?: { plain?: boolean; note?: string; onShowRealMap?: () => void }
  onEditAssumptions?: () => void
}) {
  const [page, go] = useResultsPage()
  // Read once: a volunteer's card QR lands here, and the day page then opens on the volunteers list.
  const [toVolunteers] = useState(() => location.hash === VOLUNTEERS_HASH)
  const [focus, setFocus] = useState<{ p: Vec2; n: number } | null>(null)
  const [packed, setPacked] = useState(false)
  const [controls, setControls] = useState<HTMLElement | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLElement>(null)
  const plan = result ? event.plan : null
  const ready = !!plan && !!result
  const shown: ResultsPage = ready ? page : 'result'
  // One element for every page (the print pack keeps its date), so each page is put back to its top.
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [shown])
  const reach = result ? reachOf(result, scenario) : null
  const places = layout.elements.filter((e) => e.kind === 'target')
  const noVerdict = reach?.level === 'none' ? noVerdictText(reach, scenario.mode, places.length > 0 && places.every((e) => e.open), entryOnly(layout)) : null
  const near = result ? nearestLabel(layout, result.metrics.peakDensityAt) : ''
  const card = plan ? verdictCard(plan, scenario, near, event.checking) : null
  const limit = plan ? limitText(plan) : null
  const window_ = plan ? crushWindow(plan.timeline) : null
  const assumed = assumptions(runLayout, scenario)
  const fixable = !!result && (result.metrics.minutesAboveDanger > 0 || plan?.verdict === 'tight')
  const tight = plan && result ? tightReason(plan, result.metrics, scenario) : null
  const why = shortCause(cause)

  const findings: Record<ResultsPage, string> | null =
    plan && result
      ? {
          result: head.length > 24 ? 'No crush risk found' : head,
          safer: saferFinding(result.metrics, checked, plan.overflowCars),
          more: moreFinding(plan),
          day: dayFinding(plan),
          papers: 'Police letter, banners',
          share: 'WhatsApp, plan link',
          how: 'Numbers and sources',
        }
      : null
  const i = PAGES.findIndex((p) => p.id === shown)
  const next = PAGES[i + 1]
  const open = (p: ResultsPage) => {
    go(p)
    title.current?.focus({ preventScroll: true })
  }
  const [place, time] = card?.risk ? [card.risk.text.slice(0, card.risk.text.lastIndexOf(', ')), card.risk.text.slice(card.risk.text.lastIndexOf(', ') + 2)] : ['', '']
  const standIn = shown === 'result' && ready && result.frames.length === 0 && !!still
  const showCompare = shown === 'safer' && !!compare
  const noMap = shown === 'more' || shown === 'papers' || shown === 'share' || shown === 'how'

  return (
    <div className={`rs rs-on-${shown}${ready ? '' : ' rs-wait'}`}>
      <header className="rs-head">
        <a href="/" className="rs-brand">
          <Mark />
          <span>MelaSafe</span>
        </a>
        <p className="rs-event">
          <strong>{layout.name || 'Your place'}</strong>
          <span className="muted">
            {n(expectedPeople(scenario))} people{estimate ? ' (an estimate)' : ''}, from {clockAt(scenario.startClock, 0)}
          </span>
        </p>
        <div className="rs-edit">{edit}</div>
        {onLanguage && (
          <div className="rs-lang" role="group" aria-label="Language of the papers and messages">
            <button type="button" className={language === 'en' ? 'rs-lang-on' : undefined} aria-pressed={language === 'en'} onClick={() => onLanguage('en')}>
              English
            </button>
            <button type="button" lang="hi" className={language === 'hi' ? 'rs-lang-on' : undefined} aria-pressed={language === 'hi'} onClick={() => onLanguage('hi')}>
              हिंदी
            </button>
          </div>
        )}
        <DarkSwitch />
      </header>

      <nav className="rs-strip" aria-label="Your results">
        {PAGES.map((p) => (
          <button type="button" key={p.id} className={p.id === shown ? 'rs-cell rs-cell-on' : 'rs-cell'} aria-current={p.id === shown ? 'page' : undefined} disabled={!ready} onClick={() => open(p.id)}>
            <span className="rs-name">{p.name}</span>
            <span className="rs-finding">
              {p.id === 'result' && ready && <span className={`rs-dot rs-${tone}`} aria-hidden="true" />}
              {findings ? findings[p.id] : noVerdict ? (p.id === 'result' ? 'Could not check' : noVerdict.cell) : p.does}
            </span>
          </button>
        ))}
      </nav>

      <main className="rs-main">
        {noVerdict && (
          <section className="rs-verdict" aria-label="The result" role="alert">
            <div className="rs-said rs-said-wide">
              <h1 ref={title} tabIndex={-1}>
                <span className="rs-word">{noVerdict.head}</span>
              </h1>
              <p className="rs-lead">{noVerdict.todo}</p>
              <p className="rs-sub">{noVerdict.why}</p>
            </div>
            <div className="rs-do">
              <button type="button" className="btn btn-main" onClick={onFixWay.go}>
                {onFixWay.label}
              </button>
            </div>
          </section>
        )}
        {shown === 'result' && !ready && !noVerdict && <section className="rs-waiting">{waiting}</section>}

        {shown === 'result' && ready && card && (
          <section className="rs-verdict" aria-label="The result">
            <div className="rs-said">
              <h1 ref={title} tabIndex={-1}>
                <span className={`rs-word rs-${tone}`}>{head}</span>
                <span className="rs-sub">
                  for {n(plan.expectedPeople)} people
                </span>
              </h1>
              {tight && <p className="rs-why-tight">{tight}</p>}
              {reach?.level === 'some' && (
                <p className="rs-left-out" role="alert">
                  {leftOutText(reach)}
                </p>
              )}
            </div>
            <div className="rs-fact">
              <p className="rs-label">Holds safely</p>
              <p className="rs-big" aria-live="polite">
                {limit ? `About ${limit}` : event.checking ? 'Working…' : event.stopped ? <Stopped what="The check" message={event.stopped} /> : 'Not worked out'}
              </p>
              <p className="rs-sub">{limit ? `people ${limitPace(scenario)}` : event.checking ? 'running smaller crowds' : ''}</p>
            </div>
            {card.risk ? (
              <div className="rs-fact">
                <p className="rs-label">{card.risk.label}</p>
                <p className="rs-big">{time}</p>
                <p className="rs-sub">{place}</p>
              </div>
            ) : (
              <div className="rs-fact">
                <p className="rs-label">Crush risk</p>
                <p className="rs-big">None found</p>
                <p className="rs-sub">in this run</p>
              </div>
            )}
            {why && (
              <div className="rs-fact">
                <p className="rs-label">Why</p>
                <p className="rs-big">{why.big}</p>
                <p className="rs-sub">{why.small}</p>
              </div>
            )}
            <div className="rs-do">
              {fixable && (
                <button type="button" className="btn btn-main" onClick={() => open('safer')}>
                  Make it safer
                </button>
              )}
              <button type="button" className={fixable ? 'btn' : 'btn btn-main'} onClick={() => open('day')}>
                Get banners and positions
              </button>
            </div>
          </section>
        )}
        {shown === 'result' && ready && (
          <section className="rs-notes small">
            {saved}
            {warnings}
            {changes}
            {reported}
            {notCountedShort && (
              <p className="muted">
                Not counted: {notCountedShort}.{' '}
                <button type="button" className="link-button" onClick={() => open('how')}>
                  What that means
                </button>
              </p>
            )}
          </section>
        )}

        <div className={`rs-map${noMap || (shown === 'result' && packed && ready) || standIn || showCompare ? ' rs-parked' : ''}`} inert={noMap || undefined}>
          <div className="rs-canvas">
            <ResultsMap
              page={shown}
              layout={layout}
              scenario={scenario}
              result={ready ? result : null}
              plan={plan}
              risk={window_ && result ? { p: result.metrics.peakDensityAt, label: window_.crush ? 'Crush risk' : 'Crowded' } : undefined}
              focus={focus}
              controls={controls}
              legend={
                <div className="rs-key small">
                  <span>
                    <i className="rs-dot rs-safer" /> comfortable
                  </span>
                  <span>
                    <i className="rs-dot rs-small" /> crowded
                  </span>
                  <span>
                    <i className="rs-dot rs-worse" /> crush risk
                  </span>
                  {shown === 'result' && (
                    <button type="button" className="link-button" onClick={() => setPacked(true)}>
                      See it as one picture
                    </button>
                  )}
                </div>
              }
              {...map}
            />
          </div>
          <div ref={setControls} />
        </div>
        {showCompare && <div className="rs-compare">{compare}</div>}
        {standIn && <div className="rs-packed rs-still">{still}</div>}
        {shown === 'result' && ready && packed && !standIn && (
          <div className="rs-packed">
            <button type="button" className="btn" onClick={() => setPacked(false)}>
              Back to the moving crowd
            </button>
            <CrowdMap layout={runLayout} result={result} noBuildings={noBuildings} />
          </div>
        )}
        {shown !== 'result' && plan && result && (
          <section className="rs-page" ref={body}>
            <h1 ref={title} tabIndex={-1}>
              {PAGES[i].name}
            </h1>
            {shown === 'safer' && safer}
            {shown === 'more' && <MorePage ladder={plan.ladder} startClock={scenario.startClock} worst={near} tooBig={expectedPeople(scenario) > BROWSER_CHECKS_MAX_PEOPLE} safe={safeNumber(plan)} />}
            {shown === 'day' && (
              <DayPage
                plan={plan}
                layout={layout}
                scenario={scenario}
                result={result}
                language={language}
                nothingToDo={nothingToDo}
                startOnVolunteers={toVolunteers}
                onFocus={(p) => {
                  setFocus((f) => ({ p, n: (f?.n ?? 0) + 1 }))
                  if (window.matchMedia('(max-width: 820px)').matches) window.scrollTo({ top: 0 })
                }}
              />
            )}
            {shown === 'papers' && (
              <p className="rs-lead">
                These papers say: <strong>{head}</strong> for {n(plan.expectedPeople)} people{limit ? `. Holds about ${limit}` : event.checking ? '. The safe number is still being worked out' : ''}.
              </p>
            )}
            {shown === 'how' && (
              <div className="rs-how">
                <dl className="rs-scores">
                  {scoreLines(result.metrics, scenario.mode, scenario.startClock)
                    .filter((l) => scenario.cars + scenario.twoWheelers > 0 || !/car/i.test(l.label))
                    .map((l) => (
                      <div key={l.label}>
                        <dt>{l.label}</dt>
                        <dd>
                          <strong>{l.value}</strong> {l.meaning}
                        </dd>
                      </div>
                    ))}
                </dl>
                {(notCounted.length > 0 || assumes) && (
                  <section>
                    <h2>What this check left out</h2>
                    <ul className="how-lines small">
                      {notCounted.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                      {assumes && <li>{assumes}</li>}
                      {limitNote && limit && <li>The safe number, about {limit}, is {limitNote}.</li>}
                    </ul>
                  </section>
                )}
                <HowWeKnow
                  open
                  lines={[
                    ...(cause ? [`What sets the limit: ${cause}`] : []),
                    ...(plan.crowdNote ? [`The crowd: ${plan.crowdNote}`] : []),
                    `People: ${peopleArithmetic(scenario)}.`,
                    ...[arrivalArithmetic(scenario)].filter((l): l is string => l !== null),
                    ...gateArithmetic(runLayout),
                    ...queueArithmetic(runLayout, scenario),
                    ...areaArithmetic(runLayout),
                    ...(plan.parking.length ? parkingArithmetic(scenario, runLayout) : []),
                    ...(plan.overflowCars > 0
                      ? [`In this run ${n(plan.overflowCars)} vehicles found no space. A two-wheeler needs only 0.3 of one, so more vehicles than spaces can be short.`]
                      : []),
                    ...(runLayout.elements.some(isMapBuilding)
                      ? ['Buildings from OpenStreetMap block walking; courtyards and ground-floor passages the map does not know are treated as solid.']
                      : []),
                    crushArithmetic(result.metrics),
                    ...(limit
                      ? [`Holds about ${limit}${afterPeople(scenario)}: the largest crowd with no spot at crush risk, found by rerunning with smaller and larger crowds and three different random crowds.`]
                      : []),
                    // B43: the trained model's pick is shown only on the example events (C20).
                    'Our trained model runs on a laptop, so it can only suggest changes for the example events.',
                  ]}
                  range={plan.range}
                  assumptions={assumed}
                  onEditAssumptions={onEditAssumptions}
                />
              </div>
            )}
            {/* Always the same place in the page, so the date typed on Papers is there on Share too. */}
            <div hidden={shown !== 'papers' && shown !== 'share'}>{pack(shown === 'share' ? 'share' : 'papers')}</div>
            {shown === 'papers' && written}
            {shown === 'share' && shareMore}
            {next && (
              <button type="button" className="btn rs-next" onClick={() => open(next.id)}>
                Next: {next.name}
              </button>
            )}
          </section>
        )}
      </main>

      <footer className="rs-foot small">
        <p>Flags risky spots. Does not certify an event as safe.</p>
        {links}
      </footer>
    </div>
  )
}
