import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { EventPlan, Layout, Scenario, SimResult, Vec2 } from '../../shared/types'
import { groupSigns, nextActions } from '../eventPlanView'
import { clockAt } from '../scenario'
import { volunteerCards } from '../printText'
import { cardSpeech, createReader, type SpeakLang } from '../speak'
import { CrowdAlerts } from './CrowdAlerts'

const centre = (pts: Vec2[]): Vec2 => ({ x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length })
const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const ARROW = { straight: 'straight on', left: 'turn left', right: 'turn right' }
const ARROW_MARK = { straight: '↑', left: '←', right: '→' }

type Part = 'first' | 'hours' | 'volunteers' | 'banners' | 'barricades' | 'parking' | 'crowded'

/** On the day: one list at a time, each item one tap from its place on the map. */
export function DayPage({
  plan,
  layout,
  scenario,
  result,
  language = 'en',
  nothingToDo,
  startOnVolunteers = false,
  onFocus,
}: {
  plan: EventPlan
  layout: Layout
  scenario: Scenario
  /** The run the plan came from, for the crowd alerts (B53). */
  result: SimResult
  /** The papers' language, which the alerts are written in. */
  language?: 'en' | 'hi'
  /** What to say when the plan has no action of its own. */
  nothingToDo: string
  /** Opened from a volunteer card's QR: start on the volunteers list. */
  startOnVolunteers?: boolean
  onFocus: (p: Vec2) => void
}) {
  const [part, setPart] = useState<Part>(startOnVolunteers ? 'volunteers' : 'first')
  // B44: read a volunteer's card aloud with the device's own voice. No buttons at all without speechSynthesis.
  const reader = useMemo(() => createReader(), [])
  const [lang, setLang] = useState<SpeakLang>(language)
  const [reading, setReading] = useState<string | null>(null)
  const [, setVoices] = useState(0)
  useEffect(() => {
    if (!reader) return
    const off = reader.onVoices(() => setVoices((v) => v + 1))
    return () => {
      off()
      reader.stop()
    }
  }, [reader])
  useEffect(() => {
    // Cards are read in the page's language: the header's switch moves this one too, and stops a card being read.
    reader?.stop()
    setReading(null)
    setLang(language)
  }, [language, reader])
  useEffect(() => {
    // Leaving the volunteers list stops the voice.
    if (part !== 'volunteers' && reader) {
      reader.stop()
      setReading(null)
    }
  }, [part, reader])
  const cards = useMemo(
    () => (part === 'volunteers' && reader ? { en: volunteerCards(plan, layout, scenario), hi: volunteerCards(plan, layout, scenario, null, 'hi') } : null),
    [part, reader, plan, layout, scenario],
  )
  const noHindi = reader !== null && !reader.has('hi')
  const useLang: SpeakLang = lang === 'hi' && noHindi ? 'en' : lang
  // Each reading has its own number, so a cancelled one ending late cannot mark the new one as done.
  const run = useRef(0)
  const speakCard = (id: string, l: SpeakLang) => {
    if (!reader || !cards) return
    const card = cards[l].find((c) => c.id === id)
    if (!card) return
    const mine = ++run.current
    const started = reader.speak(cardSpeech(card, l), l, () => {
      if (run.current === mine) setReading(null)
    })
    setReading(started ? id : null)
  }
  const readAloud = (id: string) => {
    if (!reader || !cards) return
    if (reading === id) {
      run.current++
      reader.stop()
      setReading(null)
      return
    }
    speakCard(id, useLang)
  }
  // Switching language while a card is being read starts that card again in the new language.
  const pickLang = (l: SpeakLang) => {
    if (l === lang) return
    setLang(l)
    if (reading) speakCard(reading, l)
  }
  const at = (min: number) => clockAt(scenario.startClock, min)
  const people = plan.posts.reduce((a, v) => a + v.people, 0)
  const actions = nextActions(plan, scenario)
  const noCars = scenario.cars + scenario.twoWheelers === 0
  const parts: { id: Part; name: string; count: string }[] = [
    { id: 'first', name: 'Do first', count: actions.length ? String(actions.length) : '' },
    { id: 'hours', name: 'Hour by hour', count: String(plan.timeline.length) },
    { id: 'volunteers', name: 'Volunteers', count: n(people) },
    { id: 'banners', name: 'Banners', count: String(plan.signs.length) },
    { id: 'barricades', name: 'Barricades', count: String(plan.barricades.length) },
    { id: 'parking', name: 'Parking', count: noCars ? 'not checked' : plan.overflowCars > 0 ? `${n(plan.overflowCars)} short` : String(plan.parking.length) },
    // Alerts tell people when to come and which way in, so an event where everyone leaves has none.
    ...(scenario.mode === 'exit-all' ? [] : [{ id: 'crowded' as const, name: 'If it gets crowded', count: '' }]),
  ]
  const item = (key: string, p: Vec2 | undefined, label: string, body: ReactNode) => (
    <li key={key}>
      <button type="button" className="plan-item" onClick={() => p && onFocus(p)} disabled={!p}>
        <span className="plan-id">{label}</span> <span>{body}</span>
      </button>
    </li>
  )
  const list = (items: ReactNode[], none: string, hint = 'Tap a line to see its place on the map.') =>
    items.length ? (
      <>
        <p className="muted small">{hint}</p>
        <ol className="plan-list">{items}</ol>
      </>
    ) : (
      <p>{none}</p>
    )

  return (
    <div className="rs-day">
      <div className="rs-segments" role="group" aria-label="On the day">
        {parts.map((p) => (
          <button type="button" key={p.id} className={part === p.id ? 'rs-segment rs-segment-on' : 'rs-segment'} aria-pressed={part === p.id} onClick={() => setPart(p.id)}>
            {p.name} {p.count && <span>{p.count}</span>}
          </button>
        ))}
      </div>
      {part === 'crowded' && <CrowdAlerts layout={layout} scenario={scenario} result={result} plan={plan} language={language} onFocus={onFocus} />}
      {part === 'first' && (
        <ol className="rs-first">
          {(actions.length ? actions : [nothingToDo]).map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ol>
      )}
      {part === 'hours' && (
        <ol className="rs-hours">
          {plan.timeline.map((t, i) => (
            <li key={i}>
              <span className="plan-time">
                {at(t.atMin)}
                {t.untilMin !== undefined ? ` to ${at(t.untilMin)}` : ''}
              </span>
              <span>{t.text}</span>
            </li>
          ))}
        </ol>
      )}
      {part === 'volunteers' && reader && plan.posts.length > 0 && (
        <div className="rs-speak" role="group" aria-label="Language to read cards aloud in">
          <span className="muted small">Read cards aloud in</span>
          <button type="button" className={useLang === 'en' ? 'rs-segment rs-segment-on' : 'rs-segment'} aria-pressed={useLang === 'en'} onClick={() => pickLang('en')}>
            English
          </button>
          <button type="button" className={useLang === 'hi' ? 'rs-segment rs-segment-on' : 'rs-segment'} aria-pressed={useLang === 'hi'} onClick={() => pickLang('hi')} disabled={noHindi} lang="hi">
            {noHindi ? 'No Hindi voice on this device' : 'हिंदी'}
          </button>
        </div>
      )}
      {part === 'volunteers' &&
        list(
          plan.posts.map((v) => (
            <li key={v.id} className={reader ? 'rs-post' : undefined}>
              <button type="button" className="plan-item" onClick={() => onFocus(v.p)}>
                <span className="plan-id">{v.id}</span> <span>{`${v.people} ${v.people === 1 ? 'person' : 'people'}: ${v.duty}`}</span>
              </button>
              {reader && (
                <button type="button" className="btn rs-read" aria-pressed={reading === v.id} aria-label={`${reading === v.id ? 'Stop reading' : 'Read aloud'} ${v.id}`} onClick={() => readAloud(v.id)} disabled={!reader.has(useLang)}>
                  {reading === v.id ? 'Stop' : 'Read aloud'}
                </button>
              )}
            </li>
          )),
          'None needed.',
        )}
      {part === 'banners' &&
        (plan.signs.length === 0 ? (
          <p>None needed.</p>
        ) : (
          <>
            <p className="muted small">Tap a number to see where it goes. Print them from Papers.</p>
            <ul className="sign-groups">
              {groupSigns(plan.signs).map((g) => (
                <li key={`${g.audience} ${g.label}`}>
                  <p>
                    <strong>“{g.label}”</strong> {g.signs.length} {g.signs.length === 1 ? 'banner' : 'banners'} for people{' '}
                    {g.audience === 'drive' ? 'driving' : 'walking'} in
                  </p>
                  <div className="row">
                    {g.signs.map((s) => (
                      <button type="button" className="btn sign-chip" key={s.id} onClick={() => onFocus(s.p)} aria-label={`${s.id}, arrow ${ARROW[s.arrow]}. Show on the map`}>
                        {s.id} <span aria-hidden="true">{ARROW_MARK[s.arrow]}</span>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </>
        ))}
      {part === 'barricades' &&
        list(
          plan.barricades.map((b) => item(b.id, b.points.length ? centre(b.points) : undefined, b.id, b.reason)),
          'None needed.',
        )}
      {part === 'parking' &&
        (noCars ? (
          <p>No cars were entered for this event, so parking was not checked.</p>
        ) : (
          <>
            {plan.overflowCars > 0 && (
              <p>
                <strong>{n(plan.overflowCars)} cars will not fit.</strong> Ask guests to share cars or come by auto, or find more parking nearby.
              </p>
            )}
            {list(
              plan.parking.map((lot, i) => {
                const e = layout.elements.find((x) => x.id === lot.lotId)
                const full = lot.fullAtMin !== undefined ? `, full at ${at(lot.fullAtMin)}` : ''
                return item(lot.lotId, e?.points.length ? centre(e.points) : undefined, `P${i + 1}`, `${lot.label}: ${n(lot.carsParked)} of ${n(lot.capacity)} cars${full}`)
              }),
              'No parking is drawn.',
            )}
          </>
        ))}
    </div>
  )
}
