// B52: what the poster and the WhatsApp text tell the people who come, from the visitor link's payload alone (A43), in English or
// Hindi. Every time is a forecast from the organiser's plan, and says so: nothing here is live.
import { clockAt } from './scenario'
import type { VisitorPayload } from './visitorLink'

export type VisitorLang = 'en' | 'hi'

export interface VisitorTexts {
  /** "Kartik Purnima morning" */
  title: string
  /** "Brahma Temple, Pushkar Mela" */
  place: string
  /** "Sunday, 20 December 2026, from 5:00 AM", or only the time when there is no date. */
  when: string
  /** When to come: the busy window, the calmer times, when the place is full. */
  come: string[]
  /** The ways in, parking, drop-off, and the cars that will not fit. */
  there: string[]
  /** Where to meet if lost, what volunteers wear, the helpline. */
  help: string[]
  /** That this is a forecast, not live. */
  note: string
}

const nameOr = (name: string, fallback: string) => name.trim() || fallback
const n = (v: number) => Math.round(v).toLocaleString('en-IN')

/** The poster's and the message's words. `dateText` is the date as the papers write it (formatEventDate), or ''. */
export function visitorTexts(p: VisitorPayload, dateText: string, lang: VisitorLang): VisitorTexts {
  const hi = lang === 'hi'
  const t = (min: number) => clockAt(p.start, min)
  // "5:51 to 7:30 AM", as the result page says it: the first AM or PM only when the two differ.
  const span = (a: number, b: number) => {
    const [from, to] = [t(a), t(b)]
    const first = from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from
    return hi ? `${first} से ${to} तक` : `${first} to ${to}`
  }

  const come: string[] = []
  if (p.busy) {
    const how = p.busy.crush ? (hi ? 'बहुत ज़्यादा भीड़' : 'Packed') : hi ? 'भीड़' : 'Crowded'
    come.push(hi ? `${span(p.busy.fromMin, p.busy.toMin)} ${how} (अनुमान)।` : `${how} ${span(p.busy.fromMin, p.busy.toMin)} (expected).`)
  } else {
    come.push(hi ? 'ज़्यादा भीड़ होने का अनुमान नहीं है।' : 'It is not expected to get crowded.')
  }
  for (const q of p.quiet) {
    if (q.fromMin <= 0) come.push(hi ? `${t(q.toMin)} से पहले कम भीड़। तभी आएँ।` : `Calmer before ${t(q.toMin)}: come then.`)
    else come.push(hi ? `${span(q.fromMin, q.toMin)} कम भीड़।` : `Calmer ${span(q.fromMin, q.toMin)}.`)
  }
  if (p.fullAtMin !== undefined)
    come.push(hi ? `${t(p.fullAtMin)} तक जगह भर जाने का अनुमान है। उसके बाद और लोग अंदर नहीं जा पाएँगे।` : `Expected to be full by ${t(p.fullAtMin)}. After that nobody else gets in.`)

  const there: string[] = []
  const many = p.waysIn.length > 1
  p.waysIn.forEach((w, i) => {
    const name = nameOr(w.name, hi ? `रास्ता ${i + 1}` : `Way in ${i + 1}`)
    const share = many && w.share !== undefined ? (hi ? ` (${Math.round(w.share * 100)}% लोग)` : ` (${Math.round(w.share * 100)}% of people)`) : ''
    const busiest = w.busiest ? (hi ? `, सबसे ज़्यादा भीड़ ${span(w.busiest.fromMin, w.busiest.toMin)}` : `, busiest ${span(w.busiest.fromMin, w.busiest.toMin)}`) : ''
    there.push(hi ? `अंदर जाने का रास्ता: ${name}${share}${busiest}।` : `Way in: ${name}${share}${busiest}.`)
  })
  p.parking.forEach((k, i) => {
    const name = nameOr(k.name, hi ? `पार्किंग ${i + 1}` : `Parking ${i + 1}`)
    const full = k.fullAtMin !== undefined ? (hi ? `, ${t(k.fullAtMin)} तक भर जाने का अनुमान` : `, expected full by ${t(k.fullAtMin)}`) : ''
    there.push(hi ? `पार्किंग: ${name}, ${n(k.capacity)} गाड़ियाँ${full}।` : `Parking: ${name}, ${n(k.capacity)} cars${full}.`)
  })
  p.dropoffs.forEach((d, i) => {
    const name = nameOr(d.name, hi ? `उतरने की जगह ${i + 1}` : `Drop-off ${i + 1}`)
    there.push(hi ? `ऑटो या गाड़ी से उतरने की जगह: ${name}।` : `Auto or car drop-off: ${name}.`)
  })
  if (p.carsWithoutSpace > 0)
    there.push(
      hi
        ? `लगभग ${n(p.carsWithoutSpace)} गाड़ियों को पार्किंग नहीं मिलेगी। 3 या 4 लोग एक ऑटो या एक गाड़ी में साथ आएँ।`
        : `About ${n(p.carsWithoutSpace)} cars will not find parking. Come 3 or 4 to an auto or a car.`,
    )

  const help: string[] = []
  const meet = p.posts.find((v) => v.id === p.meetAt)
  if (meet) {
    const at = meet.name.trim() ? (hi ? `, ${meet.name}` : `, ${meet.name}`) : ''
    help.push(hi ? `बिछड़ जाएँ तो: स्वयंसेवक ${meet.id}${at} पर मिलें।` : `If you are lost: meet at volunteer post ${meet.id}${at}.`)
  }
  if (p.wear) help.push(hi ? `स्वयंसेवकों की पहचान: ${p.wear}।` : `Volunteers wear: ${p.wear}.`)
  if (p.helpline) help.push(hi ? `हेल्पलाइन: ${p.helpline}` : `Helpline: ${p.helpline}`)

  const from = t(0)
  return {
    title: p.event,
    place: p.place,
    when: dateText ? (hi ? `${dateText}, ${from} से` : `${dateText}, from ${from}`) : hi ? `${from} से` : `From ${from}`,
    come,
    there,
    help,
    note: hi ? 'आयोजक की योजना से बना अनुमान, लाइव जानकारी नहीं।' : "A forecast from the organiser's plan, not live.",
  }
}

/** The WhatsApp text for visitors: the event, when to come, getting there, help, and the link to the visitor page. */
export function visitorMessage(texts: VisitorTexts, link: string, lang: VisitorLang): string {
  const hi = lang === 'hi'
  const head = `${texts.title}, ${texts.place}\n${texts.when}`
  const block = (title: string, lines: string[]) => (lines.length ? `${title}\n${lines.join('\n')}` : '')
  return [
    head,
    block(hi ? 'कब आएँ' : 'When to come', texts.come),
    block(hi ? 'कैसे पहुँचें' : 'Getting there', texts.there),
    block(hi ? 'मदद' : 'If you need help', texts.help),
    `${hi ? 'नक्शा, समय और रास्ता' : 'Map, times and directions'}: ${link}\n${texts.note}`,
  ]
    .filter((s) => s.length > 0)
    .join('\n\n')
}
