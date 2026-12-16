// D09: the visitor page's own lines, from the visitor link alone (A43). Light on purpose: the page opens on a cheap phone and must
// never load the simulator, so this imports only small helpers.
import { toLocal } from '../shared/geo'
import type { LatLng, Vec2 } from '../shared/types'
import { clockAt } from '../app/scenario'
import type { VisitorPayload } from '../app/visitorLink'
import type { VisitorLang } from '../app/visitorText'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Sunday, 20 December 2026", as the printed papers write it; '' for no date or a bad one. */
export function dateInEnglish(iso: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  if (!m) return ''
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return ''
  return `${DAYS[date.getUTCDay()]}, ${d} ${MONTHS[mo - 1]} ${y}`
}

/** Minutes since the event started at `now` on the phone's clock, or null when it is not the event day (or there is no date). */
export function minutesIn(p: Pick<VisitorPayload, 'date' | 'start'>, now: Date): number | null {
  if (!p.date) return null
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  if (day !== p.date) return null
  const [h, m] = p.start.split(':').map(Number)
  return now.getHours() * 60 + now.getMinutes() - (h * 60 + m)
}

/** "Right now (expected): ..." only on the event day and inside the hours the plan covers; null otherwise. */
export function nowLine(p: VisitorPayload, now: Date, lang: VisitorLang): string | null {
  const min = minutesIn(p, now)
  if (min === null || min < 0 || min >= p.endMin) return null
  const level = p.levels[Math.floor(min / 10)] ?? 0
  const hi = lang === 'hi'
  const say = hi
    ? ['आराम से जगह है', 'भीड़ बढ़ रही है', 'बहुत ज़्यादा भीड़। अभी अंदर न जाएँ, थोड़ा रुकें'][level]
    : ['comfortable', 'getting crowded', 'packed. Wait before you go in'][level]
  return hi ? `अभी (अनुमान): ${say}।` : `Right now (expected): ${say}.`
}

/** The text to send friends, to come together in one auto. */
export function inviteText(p: VisitorPayload, dateText: string, lang: VisitorLang): string {
  const hi = lang === 'hi'
  const calm = p.quiet[0]
  const t = (min: number) => clockAt(p.start, min)
  if (hi) {
    const when = dateText ? ` ${dateText} को` : ''
    const before = calm ? ` ${t(calm.toMin)} से पहले कम भीड़ रहेगी, तब तक पहुँचें?` : ''
    return `मैं${when} ${p.event}, ${p.place} जा रहा/रही हूँ। एक ऑटो में साथ चलें?${before}`
  }
  const when = dateText ? ` on ${dateText}` : ''
  const before = calm ? ` It should be calmer before ${t(calm.toMin)}, so shall we get there by then?` : ''
  return `I'm going to ${p.event}, ${p.place}${when}. Shall we share an auto?${before}`
}

export interface WayOut {
  name: string
  at: Vec2
  metres: number
}

/** The nearest way in or way out from where the phone is, as the crow flies. Null when the plan has none. */
export function nearestWayOut(p: VisitorPayload, me: LatLng): WayOut | null {
  const here = toLocal(me, p.origin)
  const all = [...p.waysIn, ...p.exits]
  let best: WayOut | null = null
  all.forEach((w, i) => {
    const metres = Math.hypot(w.at.x - here.x, w.at.y - here.y)
    if (!best || metres < best.metres) best = { name: w.name.trim() || `Way in ${i + 1}`, at: w.at, metres }
  })
  return best
}

/** "Nearest way out: Main steps (north), 80 m" in the chosen language; far away (over 5 km) says so instead. */
export function wayOutLine(w: WayOut, lang: VisitorLang): string {
  const hi = lang === 'hi'
  if (w.metres > 5000) return hi ? 'आप अभी कार्यक्रम से दूर हैं।' : 'You are far from the event for now.'
  const m = w.metres < 100 ? Math.max(5, Math.round(w.metres / 5) * 5) : Math.round(w.metres / 10) * 10
  return hi ? `सबसे पास का रास्ता: ${w.name}, ${m} मीटर` : `Nearest way out: ${w.name}, ${m} m`
}

/** A Directions link: the phone's own maps app at that point. No map tiles of Google's load in MelaSafe. */
export const directionsUrl = (at: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lng}`
