// D09: the page the people who come open from the poster, banner or WhatsApp (/go#v=...). It opens at once: everything comes from the
// link (A43), worked out on the organiser's laptop; the phone runs no simulation. The map loads after the text.
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { DarkSwitch } from '../app/DarkSwitch'
import { formatEventDateHindi } from '../app/hindi'
import { clockAt } from '../app/scenario'
import { createReader, type SpeakLang } from '../app/speak'
import { expandShort, shortIdFromHash } from '../app/shortLink'
import { decodeVisitor, visitorCode, visitorLatLng, type VisitorPayload } from '../app/visitorLink'
import { visitorTexts, type VisitorLang } from '../app/visitorText'
import type { LatLng } from '../shared/types'
import { dateInEnglish, directionsUrl, inviteText, nearestWayOut, nowLine, wayOutLine } from './visitorLines'

const VisitorMap = lazy(() => import('./VisitorMap'))

type Loaded = { state: 'loading' } | { state: 'broken' } | { state: 'ok'; payload: VisitorPayload }

export function VisitorPage() {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    // /go#v=<the whole plan> (A43) or /go#s=<id> (C26: the same text, kept by /api/short).
    const code = visitorCode(location.hash)
    const id = shortIdFromHash(location.hash)
    if (!code && !id) return setLoaded({ state: 'broken' })
    ;(code ? Promise.resolve(code) : expandShort(id!))
      .then((text) => (text ? decodeVisitor(text) : null))
      .then((payload) => setLoaded(payload ? { state: 'ok', payload } : { state: 'broken' }))
      .catch(() => setLoaded({ state: 'broken' }))
  }, [])

  if (loaded.state === 'loading') return <main className="vp" aria-busy="true" />
  if (loaded.state === 'broken')
    return (
      <main className="vp">
        <h1>This link does not open</h1>
        <p>Ask the organiser for a new one.</p>
        <p lang="hi">यह लिंक नहीं खुल रहा। आयोजक से नया लिंक माँगें।</p>
      </main>
    )
  return <Visitor p={loaded.payload} />
}

function Visitor({ p }: { p: VisitorPayload }) {
  const [lang, setLang] = useState<VisitorLang>(() => (navigator.language?.startsWith('hi') ? 'hi' : 'en'))
  const hi = lang === 'hi'
  const dateText = hi ? formatEventDateHindi(p.date ?? '') : dateInEnglish(p.date)
  const texts = useMemo(() => visitorTexts(p, dateText, lang), [p, dateText, lang])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  const rightNow = nowLine(p, now, lang)
  const [me, setMe] = useState<LatLng | null>(null)
  const [where, setWhere] = useState('')
  const [mapOn, setMapOn] = useState(false)
  // The words first; the map's code and tiles after the first paint.
  useEffect(() => {
    const id = setTimeout(() => setMapOn(true), 300)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    document.title = `${p.event}: when to come`
    document.documentElement.lang = lang
  }, [p.event, lang])

  function locate() {
    if (!navigator.geolocation) return setWhere(hi ? 'इस फ़ोन पर जगह नहीं मिल सकती।' : 'This phone cannot give its location.')
    setWhere(hi ? 'आपकी जगह ढूँढ रहे हैं…' : 'Finding where you are…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const at = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setMe(at)
        const w = nearestWayOut(p, at)
        setWhere(w ? wayOutLine(w, lang) : '')
      },
      () => setWhere(hi ? 'जगह की अनुमति नहीं मिली। बाकी पेज वैसे ही काम करता है।' : 'No location: that is fine, the rest of the page works without it.'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    )
  }

  const t = (min: number) => clockAt(p.start, min)
  const there = [
    ...p.waysIn.map((w) => w.at),
    ...p.parking.map((k) => k.at),
    ...p.dropoffs.map((d) => d.at),
  ]
  const meet = p.posts.find((v) => v.id === p.meetAt)
  // The heading lines have no full stop of their own; the rest end with one.
  const speech = [[texts.title, texts.place, texts.when].join(hi ? '। ' : '. ') + (hi ? '।' : '.'), ...(rightNow ? [rightNow] : []), ...texts.come, ...texts.there, ...texts.help].join(' ')

  return (
    <main className="vp" lang={lang}>
      <header className="vp-top">
        <div className="vp-tools">
          <div className="rs-lang" role="group" aria-label="Language">
            <button type="button" className={!hi ? 'rs-segment rs-segment-on' : 'rs-segment'} aria-pressed={!hi} onClick={() => setLang('en')}>
              English
            </button>
            <button type="button" className={hi ? 'rs-segment rs-segment-on' : 'rs-segment'} aria-pressed={hi} lang="hi" onClick={() => setLang('hi')}>
              हिंदी
            </button>
          </div>
          <DarkSwitch />
        </div>
        <h1>{texts.title}</h1>
        <p className="vp-place">{texts.place}</p>
        <p className="vp-when">{texts.when}</p>
        <ReadAloud text={speech} lang={lang} />
      </header>

      <section aria-labelledby="vp-come">
        <h2 id="vp-come">{hi ? 'कब आएँ' : 'When to come'}</h2>
        {rightNow && <p className="vp-now">{rightNow}</p>}
        <figure className="vp-bar">
          <div className="vp-bars" role="img" aria-label={hi ? 'हर 10 मिनट की अनुमानित भीड़' : 'Expected crowd, every 10 minutes'}>
            {p.levels.map((l, i) => (
              <span key={i} className={`vp-l${l}`} title={`${t(i * 10)}: ${[hi ? 'आराम' : 'comfortable', hi ? 'भीड़' : 'crowded', hi ? 'बहुत भीड़' : 'packed'][l]}`} />
            ))}
          </div>
          <figcaption>
            <span>{t(0)}</span>
            <span>{t(p.endMin)}</span>
          </figcaption>
          <p className="vp-key small">
            <span className="vp-l0" /> {hi ? 'आराम' : 'Comfortable'} <span className="vp-l1" /> {hi ? 'भीड़' : 'Crowded'} <span className="vp-l2" /> {hi ? 'बहुत भीड़' : 'Packed'}
          </p>
        </figure>
        <ul className="vp-lines">
          {texts.come.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="vp-there">
        <h2 id="vp-there">{hi ? 'कैसे पहुँचें' : 'Getting there'}</h2>
        <ul className="vp-lines">
          {texts.there.map((l, i) => (
            <li key={l} className="vp-go">
              <span>{l}</span>
              {there[i] && (
                <a className="btn" href={directionsUrl(visitorLatLng(p, there[i]))} target="_blank" rel="noopener noreferrer">
                  {hi ? 'रास्ता देखें' : 'Directions'}
                </a>
              )}
            </li>
          ))}
        </ul>
        {p.carsWithoutSpace > 0 && (
          <a className="btn" href={'https://wa.me/?text=' + encodeURIComponent(inviteText(p, dateText, lang))} target="_blank" rel="noopener noreferrer">
            {hi ? 'WhatsApp पर साथ चलने को कहें' : 'Invite friends to share an auto on WhatsApp'}
          </a>
        )}
      </section>

      <section aria-labelledby="vp-map">
        <h2 id="vp-map">{hi ? 'नक्शा' : 'Map'}</h2>
        <div className="vp-map">
          {mapOn && (
            <Suspense fallback={null}>
              <VisitorMap p={p} me={me} lang={lang} />
            </Suspense>
          )}
        </div>
        <button type="button" className="btn" onClick={locate}>
          {hi ? 'मैं कहाँ हूँ, दिखाएँ' : 'Show where I am'}
        </button>
        <p className="vp-where" aria-live="polite">
          {where || (hi ? 'आपकी जगह इसी फ़ोन पर रहती है, कहीं भेजी नहीं जाती।' : 'Your location stays on this phone. It is never sent anywhere.')}
        </p>
      </section>

      <section aria-labelledby="vp-help">
        <h2 id="vp-help">{hi ? 'बिछड़ जाएँ या मदद चाहिए' : 'If you are lost or need help'}</h2>
        {texts.help.length === 0 ? (
          <p>{hi ? 'किसी स्वयंसेवक या पुलिस से पूछें।' : 'Ask any volunteer or the police.'}</p>
        ) : (
          <ul className="vp-lines">
            {texts.help.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )}
        <div className="vp-actions">
          {meet && (
            <a className="btn" href={directionsUrl(visitorLatLng(p, meet.at))} target="_blank" rel="noopener noreferrer">
              {hi ? 'मिलने की जगह का रास्ता' : 'Directions to the meeting point'}
            </a>
          )}
          {p.helpline && (
            <a className="btn" href={`tel:${p.helpline.replace(/[^\d+]/g, '')}`}>
              {hi ? 'हेल्पलाइन पर कॉल करें' : 'Call the helpline'}
            </a>
          )}
        </div>
      </section>

      <footer className="vp-foot small">
        <p>{texts.note}</p>
        <p>{hi ? 'MelaSafe से बना।' : 'Made with MelaSafe.'}</p>
      </footer>
    </main>
  )
}

/** Reads the page aloud with the phone's own voice (B44's reader); no button where the browser cannot speak. */
function ReadAloud({ text, lang }: { text: string; lang: SpeakLang }) {
  const reader = useMemo(() => createReader(), [])
  const [on, setOn] = useState(false)
  const [, setVoices] = useState(0)
  useEffect(() => {
    if (!reader) return
    const off = reader.onVoices(() => setVoices((v) => v + 1))
    return () => {
      off()
      reader.stop()
    }
  }, [reader])
  // A new language stops the old reading.
  useEffect(() => {
    reader?.stop()
    setOn(false)
  }, [lang, reader])
  if (!reader) return null
  const can = reader.has(lang)
  return (
    <button
      type="button"
      className="btn vp-read"
      disabled={!can}
      onClick={() => {
        if (on) {
          reader.stop()
          return setOn(false)
        }
        setOn(reader.speak(text, lang, () => setOn(false)))
      }}
    >
      {!can ? (lang === 'hi' ? 'इस फ़ोन में हिंदी आवाज़ नहीं है' : 'No voice on this phone') : on ? (lang === 'hi' ? 'रोकें' : 'Stop') : lang === 'hi' ? 'पढ़कर सुनाएँ' : 'Read aloud'}
    </button>
  )
}
