// The covering application to the police (C17), drafted from the plan. Pure and tested; no /api calls.
// The facts come from the permission annexure's own lines (annexureText), so the letter and the annexure never
// disagree. What only the organiser knows (name, phone, loudspeaker, first aid, fire, security) is typed by them;
// anything not typed prints as a blank line to fill by hand, never made up. These details stay in the browser:
// they are not sent to /api and not put in the plan link. Sources for each field: docs/permission-letter.md.
import type { EventPlan, Language, Layout, Metrics, Scenario } from '../shared/types'
import { annexureText, type AnnexureExtra, type AnnexureText } from './annexureText'
import { limitText } from './eventPlanView'
import { clockAt } from './scenario'

export type Officer = 'sho' | 'acp-sdm' | 'dcp' | 'cp'
export const OFFICERS: Officer[] = ['sho', 'acp-sdm', 'dcp', 'cp']

/** What the organiser types. Every field may be left empty. */
export interface Applicant {
  officer: Officer
  /** The police station or office, e.g. "Pushkar police station, Ajmer". */
  office: string
  name: string
  organisation: string
  phone: string
  address: string
  loudspeaker: '' | 'yes' | 'no'
  loudspeakerHours: string
  firstAid: string
  fire: string
  security: string
}

export const EMPTY_APPLICANT: Applicant = {
  officer: 'sho',
  office: '',
  name: '',
  organisation: '',
  phone: '',
  address: '',
  loudspeaker: '',
  loudspeakerHours: '',
  firstAid: '',
  fire: '',
  security: '',
}

/** A line to fill by hand. */
export const BLANK = '______________________'

export interface LetterBlock {
  title: string
  lines: string[]
}

export interface LetterText {
  fromTitle: string
  from: string[]
  date: string
  toTitle: string
  to: string[]
  subject: string
  salutation: string
  opening: string
  blocks: LetterBlock[]
  undertakingTitle: string
  undertaking: string
  enclosuresTitle: string
  enclosures: string[]
  closing: string
  signature: string[]
  footer: string
}

const OFFICER_TITLE: Record<'en' | 'hi', Record<Officer, string>> = {
  en: {
    sho: 'The Station House Officer (SHO)',
    'acp-sdm': 'The Assistant Commissioner of Police (ACP) / Sub-Divisional Magistrate (SDM)',
    dcp: 'The Deputy Commissioner of Police (DCP)',
    cp: 'The Commissioner of Police',
  },
  hi: {
    sho: 'थाना प्रभारी (SHO)',
    'acp-sdm': 'सहायक पुलिस आयुक्त (ACP) / उप-जिलाधिकारी (SDM)',
    dcp: 'पुलिस उपायुक्त (DCP)',
    cp: 'पुलिस आयुक्त',
  },
}

/** The officer's title, for the form's list. */
export const officerTitle = (o: Officer, language: Language) => OFFICER_TITLE[language === 'hi' ? 'hi' : 'en'][o]

const WORDS = {
  en: {
    fromTitle: 'From',
    date: `Date: ${BLANK}`,
    toTitle: 'To',
    subject: (event: string, venue: string, date: string) => `Subject: Application for permission to hold ${event} at ${venue} on ${date}`,
    salutation: 'Sir/Madam,',
    opening: (name: string, org: string, event: string, venue: string, date: string, from: string, to: string) =>
      `I, ${name}, on behalf of ${org}, request permission to hold ${event} at ${venue} on ${date}, from ${from} to ${to}. The details are below. The crowd management annexure and the event plan, both made with MelaSafe, are enclosed.`,
    titles: {
      event: 'Event, date and time',
      venue: 'Venue',
      crowd: 'Expected crowd, and what MelaSafe found',
      gates: 'Entries and exits',
      parking: 'Parking',
      barricades: 'Barricades',
      volunteers: 'Volunteers',
      timeline: 'Timeline',
      ambulance: 'Access for ambulances',
      recommendation: 'Recommendation and conditions (annexure, section 9)',
      loudspeaker: 'Loudspeaker',
      firstAid: 'First aid',
      fire: 'Fire safety',
      security: 'Security agency',
    },
    speakerYes: (hours: string) =>
      `Yes, ${hours}. We will follow the Noise Pollution (Regulation and Control) Rules, 2000: no loudspeaker between 10 PM and 6 AM, and none near a silence zone.`,
    speakerNo: 'No loudspeaker will be used.',
    speakerUnknown: `Yes / No: ${BLANK}. Hours: ${BLANK}`,
    undertakingTitle: 'Undertaking',
    undertaking: (limit: string | null) =>
      `I undertake that we will follow every condition the police set for this event, the noise rules and the enclosed safety plan; that volunteers will stop entry when the crowd reaches ${limit ? `the safe limit of about ${limit} people` : 'the limit the police set'}; and that we will cooperate with the police and other officers on duty.`,
    enclosuresTitle: 'Enclosures',
    enclosures: [
      '1. Crowd management annexure (MelaSafe).',
      '2. One-page event plan with the map (MelaSafe).',
      '3. The plan link and its QR code, to open the plan and run it again (printed on the annexure).',
    ],
    closing: 'Yours faithfully,',
    signature: (a: Applicant, typed: (v: string) => string) => [
      `Signature: ${BLANK}`,
      `Name: ${typed(a.name)}`,
      `Organisation: ${typed(a.organisation)}`,
      `Phone: ${typed(a.phone)}`,
    ],
    footer: 'Draft prepared with MelaSafe. Forms and rules differ by state and city; check with your police station.',
  },
  hi: {
    fromTitle: 'प्रेषक',
    date: `दिनांक: ${BLANK}`,
    toTitle: 'सेवा में',
    subject: (event: string, venue: string, date: string) => `विषय: ${date} को ${venue} में ${event} आयोजित करने की अनुमति हेतु आवेदन`,
    salutation: 'महोदय/महोदया,',
    opening: (name: string, org: string, event: string, venue: string, date: string, from: string, to: string) =>
      `मैं, ${name}, ${org} की ओर से, ${date} को ${from} से ${to} तक ${venue} में ${event} आयोजित करने की अनुमति के लिए आवेदन करता/करती हूँ। विवरण नीचे है। MelaSafe से बना भीड़ प्रबंधन संलग्नक और कार्यक्रम योजना साथ में है।`,
    titles: {
      event: 'कार्यक्रम, तिथि और समय',
      venue: 'स्थान',
      crowd: 'अपेक्षित भीड़, और MelaSafe का निष्कर्ष',
      gates: 'प्रवेश और निकास',
      parking: 'पार्किंग',
      barricades: 'बैरिकेड',
      volunteers: 'स्वयंसेवक',
      timeline: 'समय-सारिणी',
      ambulance: 'एम्बुलेंस का रास्ता',
      recommendation: 'सिफ़ारिश और शर्तें (संलग्नक, खंड 9)',
      loudspeaker: 'लाउडस्पीकर',
      firstAid: 'प्राथमिक चिकित्सा',
      fire: 'अग्नि सुरक्षा',
      security: 'सुरक्षा एजेंसी',
    },
    speakerYes: (hours: string) =>
      `हाँ, ${hours}। हम ध्वनि प्रदूषण (विनियमन और नियंत्रण) नियम, 2000 का पालन करेंगे: रात 10 बजे से सुबह 6 बजे तक लाउडस्पीकर नहीं, और शांत क्षेत्र के पास नहीं।`,
    speakerNo: 'लाउडस्पीकर का उपयोग नहीं होगा।',
    speakerUnknown: `हाँ / नहीं: ${BLANK}। समय: ${BLANK}`,
    undertakingTitle: 'वचन-पत्र',
    undertaking: (limit: string | null) =>
      `मैं वचन देता/देती हूँ कि हम इस कार्यक्रम के लिए पुलिस की हर शर्त, ध्वनि नियमों और संलग्न सुरक्षा योजना का पालन करेंगे; भीड़ ${limit ? `लगभग ${limit.replace(' to ', ' से ')} लोगों की सुरक्षित सीमा` : 'पुलिस की तय सीमा'} तक पहुँचते ही स्वयंसेवक प्रवेश रोक देंगे; और ड्यूटी पर तैनात पुलिस व अन्य अधिकारियों का सहयोग करेंगे।`,
    enclosuresTitle: 'संलग्नक',
    enclosures: [
      '1. भीड़ प्रबंधन संलग्नक (MelaSafe)।',
      '2. नक्शे के साथ एक पेज की कार्यक्रम योजना (MelaSafe)।',
      '3. योजना का लिंक और उसका QR कोड, योजना खोलकर दोबारा चलाने के लिए (संलग्नक पर छपा)।',
    ],
    closing: 'भवदीय,',
    signature: (a: Applicant, typed: (v: string) => string) => [
      `हस्ताक्षर: ${BLANK}`,
      `नाम: ${typed(a.name)}`,
      `संस्था: ${typed(a.organisation)}`,
      `फ़ोन: ${typed(a.phone)}`,
    ],
    footer: 'MelaSafe से तैयार मसौदा। फ़ॉर्म और नियम राज्य और शहर के हिसाब से अलग हैं; अपने थाने से पूछ लें।',
  },
}

/** An annexure item's lines by its number ("2.6"), or null when it has none. */
function itemLines(ax: AnnexureText, num: string): string[] | null {
  for (const s of ax.sections) for (const i of s.items) if (i.num === num) return i.lines && i.lines.length ? i.lines : null
  return null
}

/** The letter for this plan. `dateText` is the event date as printed ("Friday, 12 December 2026"), or ''. */
export function permissionLetterText(
  plan: EventPlan,
  layout: Layout,
  scenario: Scenario,
  metrics: Metrics,
  nearPeak: string,
  language: Language,
  dateText: string,
  extra: AnnexureExtra,
  applicant: Applicant,
): LetterText {
  const lang = language === 'hi' ? 'hi' : 'en'
  const w = WORDS[lang]
  const typed = (v: string) => v.trim() || BLANK
  const ax = annexureText(plan, layout, scenario, metrics, nearPeak, language, dateText, extra)
  const date = dateText || BLANK
  const event = scenario.name
  const venue = layout.name
  const lines = (num: string) => itemLines(ax, num) ?? [BLANK]
  // Section 9 (event approval): the recommendation is its only item with lines; the approval lines are blank.
  const recommendation = (ax.sections.find((s) => s.num === '9')?.items ?? []).find((i) => i.lines && i.lines.length > 0)

  const speaker =
    applicant.loudspeaker === 'yes' ? w.speakerYes(typed(applicant.loudspeakerHours)) : applicant.loudspeaker === 'no' ? w.speakerNo : w.speakerUnknown

  const blocks: LetterBlock[] = [
    { title: w.titles.event, lines: [event, ...lines('1.3')] },
    { title: w.titles.venue, lines: lines('1.1') },
    { title: w.titles.crowd, lines: lines('1.4') },
    { title: w.titles.gates, lines: lines('2.6') },
    { title: w.titles.parking, lines: lines('2.13') },
    { title: w.titles.barricades, lines: lines('4.4') },
    { title: w.titles.volunteers, lines: lines('4.5') },
    { title: w.titles.timeline, lines: lines('5.6') },
    { title: w.titles.ambulance, lines: lines('5.7') },
    // The quick check recommends nothing (B39), and a letter asking for permission need not say so.
    ...(recommendation?.lines && !extra.quick ? [{ title: w.titles.recommendation, lines: recommendation.lines }] : []),
    { title: w.titles.loudspeaker, lines: [speaker] },
    { title: w.titles.firstAid, lines: [typed(applicant.firstAid)] },
    { title: w.titles.fire, lines: [typed(applicant.fire)] },
    { title: w.titles.security, lines: [typed(applicant.security)] },
  ]

  return {
    fromTitle: w.fromTitle,
    from: [typed(applicant.name), typed(applicant.organisation), typed(applicant.address), typed(applicant.phone)],
    date: w.date,
    toTitle: w.toTitle,
    to: [officerTitle(applicant.officer, language), typed(applicant.office)],
    subject: w.subject(event, venue, date),
    salutation: w.salutation,
    opening: w.opening(typed(applicant.name), typed(applicant.organisation), event, venue, date, clockAt(scenario.startClock, 0), clockAt(scenario.startClock, scenario.durationMin)),
    blocks,
    undertakingTitle: w.undertakingTitle,
    undertaking: w.undertaking(limitText(plan)),
    enclosuresTitle: w.enclosuresTitle,
    enclosures: w.enclosures,
    closing: w.closing,
    signature: w.signature(applicant, typed),
    footer: w.footer,
  }
}
