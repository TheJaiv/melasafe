// The permission annexure (B22): the plan under the headings of NDMA's sample outline for a crowd
// management plan ("Managing Crowds at Events and Venues of Mass Gathering", Appendix 3.2, the
// "Event application" list, sections 1 to 9). Pure, tested. Headings MelaSafe cannot fill print
// empty with "To be filled by the organiser"; nothing is invented for them.
import type { EventPlan, Language, Layout, Metrics, RoadNetwork, Scenario, SimResult } from '../shared/types'
import { afterPeople, crushWindow, limitPace, limitText } from './eventPlanView'
import { assumptions, assumptionsInHindi, GATE_FLOW_PER_M_PER_MIN, SOURCES, SOURCES_HI } from './numbersText'
import { fixInHindi, placeInHindi } from './hindi'
import { planLists } from './printText'
import { ladderLine } from './ladderText'
import { clockAt } from './scenario'

export interface AnnexureItem {
  num: string
  title: string
  /** Filled lines; null prints "To be filled by the organiser". */
  lines: string[] | null
}

export interface AnnexureSection {
  num: string
  title: string
  items: AnnexureItem[]
  /** The outline's other items under this heading, which MelaSafe leaves to the organiser. */
  rest?: string
}

/** What D06 adds: the fix checked in full in Make it safer, and the base run's ambulance (A25). */
export interface AnnexureExtra {
  /** Only a change MelaSafe checked with a full run; `safer` is the Safer rule's verdict (fixCompare.ts). */
  tested?: { description: string; after: Metrics; safer: boolean }
  ambulance?: SimResult['ambulance']
  /** The plan is the quick check's (/check, B39): too little is drawn to approve anything, or to say nothing is needed. */
  quick?: boolean
}

/** The name of a road at an ambulance's starting node, or "" when it has none. */
export function roadAt(roads: RoadNetwork, nodeId: string): string {
  const s = roads.segments.find((x) => (x.from === nodeId || x.to === nodeId) && x.name)
  return s?.name ?? ''
}

export interface AnnexureText {
  title: string
  intro: string
  toFill: string
  sections: AnnexureSection[]
  assumptionsTitle: string
  assumptions: string[]
  footer: string
  /** The recommendation (D06), also printed in a box under the title (B29). The same object as section 9's item. */
  recommendation: AnnexureItem | null
  /** Section 9's pointer to that box. */
  recSeeAbove: string
}

/**
 * Lines that differ only in their id, merged (B29): "S10 “Exit”, near Gate 2" and "S12 “Exit”, near Gate 2"
 * become "S10, S12: “Exit”, near Gate 2". A line whose first word is not an id like S10 is kept as it is.
 */
export function mergeSameLines(lines: string[]): string[] {
  const groups = new Map<string, string[]>()
  const order: string[] = []
  for (const l of lines) {
    const m = /^([A-Z]{1,2}\d+) (.+)$/.exec(l)
    const key = m ? m[2] : `\u0000${l}`
    if (!groups.has(key)) {
      groups.set(key, [])
      order.push(key)
    }
    if (m) groups.get(key)!.push(m[1])
  }
  return order.map((k) => {
    if (k.startsWith('\u0000')) return k.slice(1)
    const ids = groups.get(k)!
    return ids.length === 1 ? `${ids[0]} ${k}` : `${ids.join(', ')}: ${k}`
  })
}

/**
 * The simulator's line on what sets the limit (src/sim/eventPlan.ts, limitBecause and parkingCause) in Hindi (B29).
 * Names and numbers are kept; a line in an unknown shape is returned in English, unchanged.
 */
export function causeInHindi(text: string): string {
  const t = text.trim()
  const going = (w: string) => (w === 'leaving' ? 'निकलते हैं' : 'आते हैं')
  const rules: [RegExp, (...m: string[]) => string][] = [
    [
      /^At the peak about ([\d,]+) people a minute reach (.+), which lets in ([\d,]+) a minute \(our assumption\)$/,
      (a, where, b) => `सबसे व्यस्त समय में लगभग ${a} लोग प्रति मिनट ${where} तक पहुँचते हैं, जहाँ प्रति मिनट ${b} लोग अंदर जा पाते हैं (हमारी मान्यता)`,
    ],
    [
      /^The (\d+) gates let in about ([\d,]+) people a minute in all \(checked or metered, our assumption\), against ([\d,]+) (arriving|leaving) at the peak$/,
      (g, a, b, w) => `${g} द्वार मिलकर लगभग ${a} लोग प्रति मिनट अंदर जाने देते हैं (जाँच या नियंत्रित, हमारी मान्यता), जबकि सबसे व्यस्त समय में ${b} लोग प्रति मिनट ${going(w)}`,
    ],
    [
      /^The (\d+) gates are ([\d.]+) m wide in all: about ([\d,]+) people a minute \(the Green Guide rate\), against ([\d,]+) (arriving|leaving) at the peak$/,
      (g, wd, a, b, w) => `${g} द्वार कुल ${wd} मीटर चौड़े: लगभग ${a} लोग प्रति मिनट (Green Guide दर), जबकि सबसे व्यस्त समय में ${b} लोग प्रति मिनट ${going(w)}`,
    ],
    [
      /^(.+) lets in about ([\d,]+) people a minute \(checked or metered, our assumption\), against ([\d,]+) (arriving|leaving) at the peak$/,
      (g, a, b, w) => `${g} लगभग ${a} लोग प्रति मिनट अंदर जाने देता है (जाँच या नियंत्रित, हमारी मान्यता), जबकि सबसे व्यस्त समय में ${b} लोग प्रति मिनट ${going(w)}`,
    ],
    [
      /^(.+) is ([\d.]+) m wide: about ([\d,]+) people a minute \(the Green Guide rate\), against ([\d,]+) (arriving|leaving) at the peak$/,
      (g, wd, a, b, w) => `${g} ${wd} मीटर चौड़ा: लगभग ${a} लोग प्रति मिनट (Green Guide दर), जबकि सबसे व्यस्त समय में ${b} लोग प्रति मिनट ${going(w)}`,
    ],
    [/^Parking: none is marked, and ([\d,]+) cars find no space$/, (c) => `पार्किंग: कोई जगह चिह्नित नहीं, और ${c} कारों को जगह नहीं मिलती`],
    [
      /^Parking: (\d+) lots? holds? ([\d,]+) cars, ([\d,]+) come, ([\d,]+) find no space$/,
      (l, cap, come, none) => `पार्किंग: ${l} जगहों में ${cap} कारों की जगह, ${come} कारें आती हैं, ${none} को जगह नहीं मिलती`,
    ],
  ]
  // A gate people also leave by (A39): the gate's own line, with both directions in place of those arriving.
  const both = /^(.+), against ([\d,]+) at the peak: ([\d,]+) arriving and ([\d,]+) leaving the same way$/.exec(t)
  if (both) {
    const [, gate, all, arriving, leaving] = both
    const oneWay = causeInHindi(`${gate}, against ${all} arriving at the peak`)
    return oneWay.replace(/ आते हैं$/, `: ${arriving} आते हैं और ${leaving} इसी रास्ते से निकलते हैं`)
  }
  for (const [re, f] of rules) {
    const m = re.exec(t)
    if (m) return f(...m.slice(1))
  }
  // The crowd's own line: an optional "Nothing is short here: <one of the lines above>. " and the busiest spot.
  const crowd = /^(?:Nothing is short here: (.+)\. )?The busiest spot, (.+), reaches ([\d.]+) people per m² \(crush risk starts at ([\d.]+)\)\.$/.exec(t)
  if (crowd) {
    const [, lead, where, d, danger] = crowd
    const leadHi = lead ? causeInHindi(lead.charAt(0).toUpperCase() + lead.slice(1)) : ''
    const spot = `सबसे भीड़ वाली जगह, ${where}, पर ${d} लोग प्रति m² (दबने का जोखिम ${danger} से शुरू)।`
    return lead ? `यहाँ कुछ कम नहीं पड़ता: ${leadHi}। ${spot}` : spot
  }
  // The crowd jams although the gate or counter looks enough (A39).
  const jam =
    /^(.+)\. That looks like enough, but in the simulation the busiest spot, (.+), reaches ([\d.]+) people per m² \(crush risk starts at ([\d.]+)\)\.$/.exec(t)
  if (jam) {
    const [, lead, where, d, danger] = jam
    return `${causeInHindi(lead)}। यह काफ़ी लगता है, लेकिन सिमुलेशन में सबसे भीड़ वाली जगह, ${where}, पर ${d} लोग प्रति m² (दबने का जोखिम ${danger} से शुरू)।`
  }
  return text
}

const n = (v: number) => Math.round(v).toLocaleString('en-IN')
const length = (pts: { x: number; y: number }[]) =>
  pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0)
const round1 = (v: number) => Math.round(v * 10) / 10

/** Fixed words, English and Hindi. Item titles follow NDMA's wording. */
const WORDS = {
  en: {
    title: 'Crowd management annexure',
    intro:
      'For a permission application. Headings and their order follow NDMA, "Managing Crowds at Events and Venues of Mass Gathering", Appendix 3.2 (event application).',
    toFill: 'To be filled by the organiser',
    others: 'Other items under this heading',
    assumptionsTitle: 'Assumptions and sources',
    footer: 'Prepared with MelaSafe, a planning aid. Figures are estimates from a simulation.',
    recSeeAbove: 'In the box under the title, on page 1.',
    asIn: (num: string) => `As in ${num} above.`,
    s: [
      'Event / venue details',
      'Site plan',
      'Hazard and risk assessment',
      'Safety and security plan',
      'Preparedness and capacity building',
      'Health, hygiene and medical services',
      'Emergency response plan',
      'Event / venue plan management: rehearsal, review and revision',
      'Event approval',
    ],
    location: 'Event location',
    duration: 'Duration of event (schedule and timing)',
    expected: 'Expected number of people',
    activities: 'Details of activities and how, when and where they take place',
    entryExit: 'Entry and exit points at event venue',
    holding: 'Holding area(s), queue complex(s), routes for movement',
    parking: 'Parking lots',
    hazardPoints: 'Hazard points',
    emergencyExits: 'Emergency exits',
    crowdRisk: 'Crowd crush risk, from the simulation',
    otherHazards: 'Other hazards (fire, structures, electrical, weather)',
    signage: 'Signage',
    barricading: 'Critical control points: location, type and purpose of barricading',
    crowdMgmt: 'Crowd management (number of volunteers, police and others, responsibilities, location)',
    entryArr: 'Entry and exit arrangements',
    holdingCap: 'Safe holding capacity calculation',
    vehicles: 'Vehicular access and exit, car parking arrangements',
    flow: 'Visitors flow management',
    approvalLines: ['Approving officer (name, designation):', 'Date:', 'Decision and conditions:', 'Signature and seal:'],
    rest2: '2.1 to 2.5 transport hubs, stay, kiosks, places of interest, meeting points; 2.8 to 2.12 watch towers, CCTV, police deployment and posts, lost and found; 2.14 to 2.16 health facilities, shops, food; 2.19 to 2.22 assembly points, first aid, fire and ambulance, emergency operations centre',
    rest1: '1.2 history, 1.5 admission, 1.7 to 1.8 management structure and control room, 1.9 special arrangements, 1.10 temporary structures, 1.11 contact details',
    rest4: '4.1 safety policy, 4.6 to 4.7 home guards, civil defence and security agencies, 4.9 fire precautions, 4.10 to 4.12 structures, electrical, environment, 4.14 medical cover, 4.15 to 4.19 site traffic, emergency power, fireworks, gas cylinders, fire drills, 4.20 to 4.21 communication plan and command chain, 4.22 to 4.24 security screening',
    rest5: '5.1 to 5.5 control room, public information, awareness, utilities, first aid; 5.8 to 5.20 hazards, special needs, transport, lost and found, contractors, chain of command, incident reporting, training',
    gate: (label: string, w: number, role: string) => `${label}: ${w} m wide${role}, about ${n(w * GATE_FLOW_PER_M_PER_MIN)} people a minute at the Green Guide rate`,
    wayOut: ', way out only',
    wayIn: ', way in only',
    claimed: (people: number, window: string) => `Claimed: ${n(people)} people${window}.`,
    holds: (limit: string, same: string) => `This layout holds about ${limit} people ${same}, with no spot at crush risk (MelaSafe, several runs).`,
    holdsUnknown: 'Safe limit not worked out yet: run the check in MelaSafe before attaching this page.',
    because: (b: string) => `What sets the limit: ${b}`,
    duration2: (from: string, to: string, window: string) => `${from} to ${to}; people${window}.`,
    target: (label: string, perMin: number) => `${label}: people queue and are let in about ${n(perMin)} a minute (an assumption).`,
    batch: (size: number, every: number) => `People are held and let in ${n(size)} at a time every ${n(every)} minutes.`,
    noHolding: 'No holding area drawn.',
    noExits: 'No exit-only gate drawn; all gates are used both ways.',
    crush: (from: string, to: string, near: string) => `Crush risk (5 or more people per m²) near ${near}, ${from} to ${to}.`,
    noCrush: 'No spot reached crush risk (5 people per m²) in the run.',
    minutes: (min: number, max: number, runs: number) => `Minutes at crush risk across ${runs} runs: ${n(min)} to ${n(max)}.`,
    peak: (v: string) => `Peak density: ${v} people per m².`,
    recTitle: 'Recommendation from MelaSafe’s runs (the officer decides)',
    recWithConditions: (limit: string, claimed: string) => `Approve up to ${limit} as planned, or ${claimed} with these conditions:`,
    recFix: (d: string, b: number, a: number) => `${d} (checked with a full run: ${n(b)} min at crush risk before, ${n(a)} after).`,
    recLowers: (limit: string, d: string, b: number, a: number) =>
      `Approve up to ${limit}. A tested change, ${d.charAt(0).toLowerCase() + d.slice(1)}, cuts time at crush risk from ${n(b)} to ${n(a)} min in a full run, but does not remove it.`,
    recNone: (limit: string, claimed: string) => `No tested change makes ${claimed} safe. Approve up to ${limit}.`,
    recUntested: (limit: string) => `No change was tested. Approve up to ${limit}.`,
    recQuick:
      'No recommendation: this was a quick check. It did not count the venue’s own walls, vehicles or stalls. Use the Full planner for a recommendation.',
    notWorkedOut: 'Not worked out in the quick check.',
    recSafe: (claimed: string) => `Approve ${claimed} as planned, with these conditions:`,
    recSafeAlone: (claimed: string) => `Approve ${claimed} as planned.`,
    recParking: (cap: number) => `Parking: no more than ${n(cap)} cars in the marked lots (2.13); the rest share cars, come by auto, or park away and walk.`,
    recPosts: (people: number, posts: number) => `Volunteers: ${n(people)} people at the ${n(posts)} posts in 4.5, in place before the crowd builds up.`,
    people: (v: number) => `${n(v)} people`,
    ambulanceTitle: 'Access for ambulances',
    ambulance: (from: string, at: string, min: number, free: number | null) =>
      `An ambulance from ${from} to the venue at the busiest moment (${at}): about ${n(min)} min${free !== null ? `; on a free road, ${n(free)} min` : ''}.`,
    ambulanceStuck: (from: string, at: string, free: number | null) =>
      `An ambulance from ${from} did not reach the venue at the busiest moment (${at}) in the run${free !== null ? `; on a free road it takes ${n(free)} min` : ''}. Keep a route clear.`,
    nearestRoad: 'the nearest main road',
  },
  hi: {
    title: 'भीड़ प्रबंधन संलग्नक',
    intro:
      'अनुमति आवेदन के लिए। शीर्षक और उनका क्रम NDMA, "Managing Crowds at Events and Venues of Mass Gathering", परिशिष्ट 3.2 (कार्यक्रम आवेदन) के अनुसार।',
    toFill: 'आयोजक द्वारा भरा जाए',
    others: 'इस शीर्षक के अन्य बिंदु',
    assumptionsTitle: 'मान्यताएँ और स्रोत',
    footer: 'MelaSafe की मदद से तैयार, एक योजना सहायक। आँकड़े सिमुलेशन से अनुमान हैं।',
    recSeeAbove: 'पृष्ठ 1 पर शीर्षक के नीचे के बॉक्स में।',
    asIn: (num: string) => `ऊपर ${num} के अनुसार।`,
    s: [
      'कार्यक्रम / स्थल का विवरण',
      'स्थल योजना',
      'खतरा और जोखिम आकलन',
      'सुरक्षा योजना',
      'तैयारी और क्षमता निर्माण',
      'स्वास्थ्य, स्वच्छता और चिकित्सा सेवाएँ',
      'आपातकालीन प्रतिक्रिया योजना',
      'योजना प्रबंधन: अभ्यास, समीक्षा और संशोधन',
      'कार्यक्रम की स्वीकृति',
    ],
    location: 'कार्यक्रम का स्थान',
    duration: 'कार्यक्रम की अवधि (समय-सारणी)',
    expected: 'अपेक्षित लोगों की संख्या',
    activities: 'गतिविधियों का विवरण: कैसे, कब और कहाँ',
    entryExit: 'स्थल पर प्रवेश और निकास द्वार',
    holding: 'होल्डिंग क्षेत्र, कतार और आवाजाही के रास्ते',
    parking: 'पार्किंग',
    hazardPoints: 'खतरे वाले स्थान',
    emergencyExits: 'आपातकालीन निकास',
    crowdRisk: 'भीड़ में दबने का जोखिम, सिमुलेशन से',
    otherHazards: 'अन्य खतरे (आग, ढाँचे, बिजली, मौसम)',
    signage: 'संकेत बोर्ड',
    barricading: 'महत्वपूर्ण नियंत्रण बिंदु: बैरिकेड का स्थान, प्रकार और उद्देश्य',
    crowdMgmt: 'भीड़ प्रबंधन (स्वयंसेवक, पुलिस आदि की संख्या, ज़िम्मेदारी, स्थान)',
    entryArr: 'प्रवेश और निकास की व्यवस्था',
    holdingCap: 'सुरक्षित क्षमता की गणना',
    vehicles: 'वाहनों का आना-जाना और पार्किंग व्यवस्था',
    flow: 'आगंतुकों के प्रवाह का प्रबंधन',
    approvalLines: ['स्वीकृति अधिकारी (नाम, पद):', 'दिनांक:', 'निर्णय और शर्तें:', 'हस्ताक्षर और मुहर:'],
    rest2: '2.1 से 2.5 परिवहन, ठहरने की जगह, सूचना केंद्र, दर्शनीय स्थल, मिलन स्थल; 2.8 से 2.12 निगरानी टावर, CCTV, पुलिस तैनाती और चौकी, खोया-पाया; 2.14 से 2.16 स्वास्थ्य, दुकानें, भोजन; 2.19 से 2.22 एकत्र होने के स्थान, प्राथमिक चिकित्सा, अग्निशमन और एम्बुलेंस, आपात संचालन केंद्र',
    rest1: '1.2 इतिहास, 1.5 प्रवेश व्यवस्था, 1.7 से 1.8 प्रबंधन ढाँचा और नियंत्रण कक्ष, 1.9 विशेष व्यवस्था, 1.10 अस्थायी ढाँचे, 1.11 संपर्क विवरण',
    rest4: '4.1 सुरक्षा नीति, 4.6 से 4.7 होम गार्ड, नागरिक सुरक्षा और सुरक्षा एजेंसियाँ, 4.9 अग्नि सुरक्षा, 4.10 से 4.12 ढाँचे, बिजली, पर्यावरण, 4.14 चिकित्सा, 4.15 से 4.19 स्थल यातायात, आपात बिजली, आतिशबाज़ी, गैस सिलेंडर, अग्नि अभ्यास, 4.20 से 4.21 संचार योजना और कमान, 4.22 से 4.24 सुरक्षा जाँच',
    rest5: '5.1 से 5.5 नियंत्रण कक्ष, जन सूचना, जागरूकता, सुविधाएँ, प्राथमिक चिकित्सा; 5.8 से 5.20 खतरे, विशेष आवश्यकता, परिवहन, खोया-पाया, ठेकेदार, कमान, घटना रिपोर्टिंग, प्रशिक्षण',
    gate: (label: string, w: number, role: string) => `${label}: ${w} मीटर चौड़ा${role}, Green Guide दर पर लगभग ${n(w * GATE_FLOW_PER_M_PER_MIN)} लोग प्रति मिनट`,
    wayOut: ', केवल निकास',
    wayIn: ', केवल प्रवेश',
    claimed: (people: number, window: string) => `दावा: ${n(people)} लोग, ${window}।`,
    holds: (limit: string, same: string) => `यह स्थल लगभग ${limit} लोगों को, ${same}, बिना दबाव के जोखिम के सँभालता है (MelaSafe, कई रन)।`,
    holdsUnknown: 'सुरक्षित सीमा अभी नहीं निकाली गई: यह पृष्ठ लगाने से पहले MelaSafe में जाँच चलाएँ।',
    because: (b: string) => `सीमा किससे तय होती है: ${b}`,
    duration2: (from: string, to: string) => `${from} से ${to} तक।`,
    target: (label: string, perMin: number) => `${label}: लोग कतार में, लगभग ${n(perMin)} प्रति मिनट अंदर (एक मान्यता)।`,
    batch: (size: number, every: number) => `लोगों को रोककर हर ${n(every)} मिनट में ${n(size)} को अंदर जाने दिया जाता है।`,
    noHolding: 'कोई होल्डिंग क्षेत्र नहीं बनाया गया।',
    noExits: 'कोई केवल-निकास द्वार नहीं; सभी द्वार दोनों ओर।',
    crush: (from: string, to: string, near: string) => `${near} के पास दबने का जोखिम (5 या अधिक लोग प्रति m²), ${from} से ${to}।`,
    noCrush: 'रन में कोई स्थान दबने के जोखिम (5 लोग प्रति m²) तक नहीं पहुँचा।',
    minutes: (min: number, max: number, runs: number) => `${runs} रन में जोखिम के मिनट: ${n(min)} से ${n(max)}।`,
    peak: (v: string) => `सबसे अधिक घनत्व: ${v} लोग प्रति m²।`,
    recTitle: 'MelaSafe के रन से सिफ़ारिश (निर्णय अधिकारी का)',
    recWithConditions: (limit: string, claimed: string) => `योजना के अनुसार ${limit} तक की अनुमति दें, या इन शर्तों के साथ ${claimed}:`,
    recFix: (d: string, b: number, a: number) => `${d} (पूरे रन से जाँचा गया: दबने के जोखिम के मिनट पहले ${n(b)}, बाद में ${n(a)})।`,
    recLowers: (limit: string, d: string, b: number, a: number) =>
      `${limit} तक की अनुमति दें। एक जाँचा गया बदलाव (${d}) पूरे रन में जोखिम के मिनट ${n(b)} से ${n(a)} करता है, पर जोखिम खत्म नहीं करता।`,
    recNone: (limit: string, claimed: string) => `कोई जाँचा गया बदलाव ${claimed} को सुरक्षित नहीं बनाता। ${limit} तक की अनुमति दें।`,
    recUntested: (limit: string) => `कोई बदलाव जाँचा नहीं गया। ${limit} तक की अनुमति दें।`,
    recQuick:
      'कोई सिफ़ारिश नहीं: यह एक त्वरित जाँच थी। इसमें स्थल की अपनी दीवारें, वाहन और स्टॉल नहीं गिने गए। सिफ़ारिश के लिए Full planner का उपयोग करें।',
    notWorkedOut: 'त्वरित जाँच में नहीं निकाला गया।',
    recSafe: (claimed: string) => `इन शर्तों के साथ योजना के अनुसार ${claimed} की अनुमति दें:`,
    recSafeAlone: (claimed: string) => `योजना के अनुसार ${claimed} की अनुमति दें।`,
    recParking: (cap: number) => `पार्किंग: चिह्नित जगहों (2.13) में ${n(cap)} से अधिक कारें नहीं; बाकी लोग कार साझा करें, ऑटो से आएँ, या दूर पार्क करके पैदल आएँ।`,
    recPosts: (people: number, posts: number) => `स्वयंसेवक: 4.5 की ${n(posts)} जगहों पर ${n(people)} लोग, भीड़ बढ़ने से पहले।`,
    people: (v: number) => `${n(v)} लोगों`,
    ambulanceTitle: 'एम्बुलेंस का रास्ता',
    ambulance: (from: string, at: string, min: number, free: number | null) =>
      `सबसे व्यस्त समय (${at}) पर ${from} से स्थल तक एम्बुलेंस: लगभग ${n(min)} मिनट${free !== null ? `; खाली सड़क पर ${n(free)} मिनट` : ''}।`,
    ambulanceStuck: (from: string, at: string, free: number | null) =>
      `सबसे व्यस्त समय (${at}) पर ${from} से एम्बुलेंस रन में स्थल तक नहीं पहुँची${free !== null ? `; खाली सड़क पर ${n(free)} मिनट` : ''}। एक रास्ता खाली रखें।`,
    nearestRoad: 'सबसे पास की मुख्य सड़क',
  },
}

/** Hindi for arrivalWindowText. */
function hindiWindow(scenario: Scenario): string {
  if (scenario.mode === 'exit-all') return 'एक साथ निकलते हुए'
  const minutes = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (minutes <= 0) return 'एक साथ आते हुए'
  if (scenario.mode === 'rush') return `ज़्यादातर ${Math.max(1, Math.round(minutes * 0.2))} मिनट के भीतर आते हुए`
  if (minutes < 90) return `${Math.round(minutes)} मिनट में आते हुए`
  return `${Math.round((minutes / 60) * 2) / 2} घंटे में आते हुए`
}

/** limitPace (eventPlanView.ts) in Hindi: what the safe number counts. */
export function limitPaceHindi(scenario: Scenario): string {
  if (scenario.mode === 'exit-all') return 'एक साथ निकलते हुए'
  const minutes = scenario.arrivalEndMin - scenario.arrivalStartMin
  if (minutes <= 0) return 'एक साथ आते हुए'
  if (scenario.mode === 'rush') return `अगर ज़्यादातर लोग उन्हीं ${Math.max(1, Math.round(minutes * 0.2))} मिनट में आएँ`
  if (minutes < 90) return `उन्हीं ${Math.round(minutes)} मिनट में आते हुए`
  return `उन्हीं ${Math.round((minutes / 60) * 2) / 2} घंटों में आते हुए`
}

const HEADLINE_HI: Record<string, string> = {
  'Not safe': 'सुरक्षित नहीं',
  Tight: 'तंग',
  'No crush risk found in this rough check': 'इस मोटी जाँच में दबने का जोखिम नहीं मिला',
  'No crush risk found': 'दबने का जोखिम नहीं मिला',
}
const VERDICT_HI = { safe: 'सुरक्षित', tight: 'तंग', unsafe: 'सुरक्षित नहीं' }

/** B47: verdictLine (eventPlanView.ts) in Hindi, for the one-page plan. `nearLabel` is nearestLabel's ("the main gate"). */
export function verdictLineHindi(plan: EventPlan, scenario: Scenario, nearLabel: string, headline?: string): string {
  const people = Math.round(plan.expectedPeople).toLocaleString('en-IN')
  const word = (headline && HEADLINE_HI[headline]) || VERDICT_HI[plan.verdict]
  const parts = [`${word}: ${people} लोग, ${hindiWindow(scenario)}।`]
  const limit = limitText(plan)
  if (limit) parts.push(`यह जगह लगभग ${limit.replace(' to ', ' से ')} लोग सँभालती है, ${limitPaceHindi(scenario)}।`)
  const w = crushWindow(plan.timeline)
  if (w) parts.push(`${placeInHindi(nearLabel)} के पास ${w.crush ? 'दबने का जोखिम' : 'भीड़'}, ${clockAt(scenario.startClock, w.atMin)} से ${clockAt(scenario.startClock, w.untilMin)}।`)
  if (plan.verdict === 'tight' && plan.overflowCars > 0) parts.push(`${plan.overflowCars.toLocaleString('en-IN')} गाड़ियों को पार्किंग नहीं मिलती।`)
  return parts.join(' ')
}

/** The annexure's text for one plan. `metrics` is the base run; `nearPeak` names the busiest spot. */
export function annexureText(
  plan: EventPlan,
  layout: Layout,
  scenario: Scenario,
  metrics: Metrics,
  nearPeakEn: string,
  language: Language,
  dateText = '',
  extra: AnnexureExtra = {},
): AnnexureText {
  const w = WORDS[language === 'hi' ? 'hi' : 'en']
  const at = (min: number) => clockAt(scenario.startClock, min)
  const hi = language === 'hi'
  // B47: in Hindi, the place's own name ("Main gate"), not "the main gate".
  const nearPeak = hi ? placeInHindi(nearPeakEn) : nearPeakEn
  const raw = planLists(plan, layout, scenario, extra.quick ? w.notWorkedOut : undefined, language)
  // B29: identical sign and barricade lines merged (B47: the Hindi lists come translated from planLists).
  const lists = {
    ...raw,
    banners: mergeSameLines(raw.banners),
    barricades: mergeSameLines(raw.barricades),
  }
  const window = language === 'hi' ? hindiWindow(scenario) : afterPeople(scenario)
  // B48's words for the safe number, as on the screens: "if most arrive within the same 24 minutes", never "in the same time".
  const same = hi ? limitPaceHindi(scenario) : limitPace(scenario)
  const limitRaw = limitText(plan)
  // B29: the range's "to" in Hindi too.
  const limit = limitRaw && hi ? limitRaw.replace(' to ', ' से ') : limitRaw

  const gates = layout.elements.filter((e) => e.kind === 'gate')
  const gateLine = (g: (typeof gates)[number]) =>
    w.gate(g.label || 'Gate', round1(g.width ?? length(g.points)), g.role === 'exit' ? w.wayOut : g.role === 'entry' ? w.wayIn : '')
  const exits = gates.filter((g) => g.role === 'exit')
  const holding = [
    ...layout.elements.filter((e) => e.kind === 'target' && e.throughputPerMin).map((t) => w.target(t.label || 'Target', t.throughputPerMin!)),
    ...(scenario.releaseBatch ? [w.batch(scenario.releaseBatch.size, scenario.releaseBatch.everyMin)] : []),
  ]
  const crush = plan.timeline.find((t) => t.untilMin !== undefined && /crush/i.test(t.text))
  const crowdRisk = [
    crush ? w.crush(at(crush.atMin), at(crush.untilMin!), nearPeak) : w.noCrush,
    ...(plan.range ? [w.minutes(plan.range.minutesAboveDanger.min, plan.range.minutesAboveDanger.max, plan.range.runs)] : []),
  ]
  const capacity = [
    w.claimed(plan.expectedPeople, window),
    limit ? w.holds(limit, same) : w.holdsUnknown,
    ...(plan.limitBecause ? [w.because(hi ? causeInHindi(plan.limitBecause) : plan.limitBecause)] : []),
    ...(plan.crowdNote ? [hi ? causeInHindi(plan.crowdNote) : plan.crowdNote] : []),
    ...(plan.ladder?.length ? [ladderLine(plan.ladder, scenario.startClock, language, nearPeak)] : []),
  ]
  const when = dateText ? `${dateText}, ` : ''

  // D06: what to approve, and on what conditions. Only changes MelaSafe checked with a full run; nothing else is a condition.
  const claimed = w.people(plan.expectedPeople)
  const cap = plan.parking.reduce((s, l) => s + l.capacity, 0)
  const conditions = [
    ...(plan.parking.length ? [w.recParking(cap)] : []),
    ...(plan.posts.length ? [w.recPosts(plan.posts.reduce((s, p) => s + p.people, 0), plan.posts.length)] : []),
  ]
  const t = extra.tested
  const fixText = t ? (hi ? fixInHindi(t.description) : t.description) : ''
  const before = metrics.minutesAboveDanger
  let recommendation: string[] | null = null
  // The crowd itself fits (no minute at crush risk and the claim is under the safe limit), even when the verdict is only "Tight"
  // for the parking (A33, Shanti Vihar): approve the claim with conditions, never "no tested change makes it safe".
  const fits = metrics.minutesAboveDanger < 1 && (plan.safeLimitRange?.low ?? plan.safeLimit ?? 0) >= plan.expectedPeople
  if (extra.quick) recommendation = [w.recQuick]
  else if (limit) {
    if (plan.verdict === 'safe' || fits) recommendation = [conditions.length ? w.recSafe(claimed) : w.recSafeAlone(claimed), ...conditions]
    else if (t?.safer && t.after.minutesAboveDanger < 1)
      recommendation = [w.recWithConditions(limit, claimed), w.recFix(fixText, before, t.after.minutesAboveDanger), ...conditions]
    else if (t?.safer) recommendation = [w.recLowers(limit, fixText, before, t.after.minutesAboveDanger)]
    else recommendation = [t ? w.recNone(limit, claimed) : w.recUntested(limit)]
  }

  // D06: A25's ambulance, sent from the nearest main road at the busiest moment.
  const amb = extra.ambulance
  const from = amb ? roadAt(layout.roads, amb.fromNodeId) || w.nearestRoad : ''
  const ambulance = amb
    ? [
        amb.minutes !== null
          ? w.ambulance(from, at(amb.atMin), amb.minutes, amb.freeFlowMinutes)
          : w.ambulanceStuck(from, at(amb.atMin), amb.freeFlowMinutes),
      ]
    : null

  const recItem: AnnexureItem | null = recommendation ? { num: '', title: w.recTitle, lines: recommendation } : null
  const sections: AnnexureSection[] = [
    {
      num: '1',
      title: w.s[0],
      items: [
        { num: '1.1', title: w.location, lines: [`${layout.name} (${layout.origin.lat.toFixed(4)}, ${layout.origin.lng.toFixed(4)})`] },
        { num: '1.3', title: w.duration, lines: [when + w.duration2(at(0), at(scenario.durationMin), window)] },
        { num: '1.4', title: w.expected, lines: capacity },
        { num: '1.6', title: w.activities, lines: [scenario.name] },
      ],
      rest: w.rest1,
    },
    {
      num: '2',
      title: w.s[1],
      items: [
        { num: '2.6', title: w.entryExit, lines: gates.length ? gates.map(gateLine) : null },
        { num: '2.7', title: w.holding, lines: holding.length ? holding : [w.noHolding] },
        { num: '2.13', title: w.parking, lines: lists.parking },
        { num: '2.17', title: w.hazardPoints, lines: crowdRisk },
        { num: '2.18', title: w.emergencyExits, lines: exits.length ? exits.map(gateLine) : [w.noExits] },
      ],
      rest: w.rest2,
    },
    {
      num: '3',
      title: w.s[2],
      items: [
        { num: '', title: w.crowdRisk, lines: [w.asIn('2.17'), w.peak(metrics.peakDensity >= 8 ? (language === 'hi' ? '8 या अधिक (मॉडल की सीमा)' : '8 or more (model limit)') : String(round1(metrics.peakDensity)))] },
        { num: '', title: w.otherHazards, lines: null },
      ],
    },
    {
      num: '4',
      title: w.s[3],
      items: [
        { num: '4.3', title: w.signage, lines: lists.banners },
        { num: '4.4', title: w.barricading, lines: lists.barricades },
        { num: '4.5', title: w.crowdMgmt, lines: lists.volunteers },
        // B29: these three repeat 2.6, 1.4 and 2.13 word for word, so they point there (the annexure must fit on two pages).
        { num: '4.8', title: w.entryArr, lines: gates.length ? [w.asIn('2.6')] : null },
        { num: '4.9', title: w.holdingCap, lines: [w.asIn('1.4')] },
        { num: '4.13', title: w.vehicles, lines: [w.asIn('2.13')] },
      ],
      rest: w.rest4,
    },
    {
      num: '5',
      title: w.s[4],
      items: [
        { num: '5.6', title: w.flow, lines: lists.timeline },
        { num: '5.7', title: w.ambulanceTitle, lines: ambulance },
      ],
      rest: w.rest5,
    },
    { num: '6', title: w.s[5], items: [] },
    { num: '7', title: w.s[6], items: [] },
    { num: '8', title: w.s[7], items: [] },
    {
      num: '9',
      title: w.s[8],
      items: [
        ...(recItem ? [recItem] : []),
        ...w.approvalLines.map((t) => ({ num: '', title: t, lines: [] })),
      ],
    },
  ]

  return {
    title: w.title,
    intro: w.intro,
    toFill: w.toFill,
    sections,
    assumptionsTitle: w.assumptionsTitle,
    assumptions: hi ? [...assumptionsInHindi(layout, scenario), ...SOURCES_HI] : [...assumptions(layout, scenario).map((a) => `${a.label}: ${a.value}`), ...SOURCES],
    footer: w.footer,
    recommendation: recItem,
    recSeeAbove: w.recSeeAbove,
  }
}

/** The label for a section's "other items" line. */
export const othersLabel = (language: Language) => WORDS[language === 'hi' ? 'hi' : 'en'].others
