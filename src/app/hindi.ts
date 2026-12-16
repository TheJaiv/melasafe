// B47: Hindi for the planner's fixed sentences (src/sim: eventPlan.ts timeline, barricades.ts reasons and duties,
// fixit.ts changes), one rule per template, like causeInHindi in annexureText.ts. Names (gates, lots, roads, the
// event) stay as the organiser wrote them. A sentence no rule knows stays as it is, so nothing is lost; the
// Hindi papers test (hindiPapers.test.ts) fails when a template is added in src/sim without a rule here.

type Rule = [RegExp, (...m: string[]) => string]

function byRules(text: string, rules: Rule[]): string | null {
  const t = text.trim()
  for (const [re, f] of rules) {
    const m = re.exec(t)
    if (m) return f(...m.slice(1))
  }
  return null
}

const COMPASS: Record<string, string> = { east: 'पूर्व', west: 'पश्चिम', north: 'उत्तर', south: 'दक्षिण' }
const compass = (w: string) => COMPASS[w] ?? w
/** The planner's stand-in names when the organiser gave none. */
const DEFAULT_NAMES: Record<string, string> = {
  gate: 'द्वार',
  'the gate': 'द्वार',
  'the road': 'सड़क',
  'drop-off': 'ड्रॉप-ऑफ़',
  parking: 'पार्किंग',
  'The place': 'स्थान',
  'the event area': 'कार्यक्रम स्थल',
}
const name = (s: string) => DEFAULT_NAMES[s] ?? s

/**
 * A place as nearestLabel gives it ("the main gate") said in Hindi: the organiser's own label, its first letter put
 * back ("Main gate"). "the busiest spot" is the planner's own words.
 */
export function placeInHindi(the: string): string {
  if (the === 'the busiest spot') return 'सबसे भीड़ वाली जगह'
  const s = the.replace(/^the /, '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "Parking A and B": a banner for several lots. */
export const labelInHindi = (label: string) => label.replace(/ and /g, ' और ')

// ------------------------------------------------------------------ volunteers' duties (barricades.ts)

const RULE_OF_THUMB = (unit: string) => (a: string, b: string) =>
  ` (सबसे व्यस्त समय में लगभग ${a} ${unit} प्रति मिनट; हर ${b} ${unit} प्रति मिनट पर एक व्यक्ति, यह हमारा अनुमान है)`
const PEOPLE_RATE = /\s*\(about ([\d,]+) people a minute at the peak; one person per ([\d,]+) a minute is our rule of thumb\)$/
const CARS_RATE = /\s*\(about ([\d,]+) cars a minute at the peak; one person per ([\d,]+) a minute is our rule of thumb\)$/

function dutySentence(s: string): string {
  let rest = s.trim()
  let tail = ''
  const people = PEOPLE_RATE.exec(rest)
  const cars = CARS_RATE.exec(rest)
  if (people) {
    tail = RULE_OF_THUMB('लोग')(people[1], people[2])
    rest = rest.slice(0, people.index)
  } else if (cars) {
    tail = RULE_OF_THUMB('गाड़ियाँ')(cars[1], cars[2])
    rest = rest.slice(0, cars.index)
  }
  const body = byRules(rest, [
    [/^Keep the gate clear; stop entry if people stand still inside$/, () => 'द्वार खाली रखें; अगर अंदर लोग रुक जाएँ तो प्रवेश रोकें'],
    [/^Stop cars while people cross$/, () => 'जब लोग सड़क पार करें, तब गाड़ियाँ रोकें'],
    [/^Keep people moving; if it gets packed, tell the gate to pause entry$/, () => 'लोगों को चलते रहने दें; भीड़ ठसाठस हो जाए तो द्वार पर प्रवेश रुकवाएँ'],
    [/^Direct cars; when full, close it and send cars to (.+)$/, (to) => `गाड़ियों को रास्ता दिखाएँ; भर जाने पर इसे बंद करें और गाड़ियों को ${to} भेजें`],
    [/^Direct cars; when full, close it and turn cars away politely$/, () => 'गाड़ियों को रास्ता दिखाएँ; भर जाने पर इसे बंद करें और गाड़ियों को विनम्रता से लौटा दें'],
  ])
  return body === null ? s.trim() : body + tail
}

/** A post's duty in Hindi. Merged posts join duties with ". " (barricades.ts). */
export function dutyInHindi(duty: string): string {
  return duty
    .split(/\.\s+(?=[A-Z])/)
    .map(dutySentence)
    .join('। ')
}

// ------------------------------------------------------------------ Fix it's changes (fixit.ts)

const minutesHi = (s: string) => s.replace(/(\d+(?:\.\d+)?) minutes?/g, '$1 मिनट').replace(/(\d+(?:\.\d+)?) hours?/g, '$1 घंटे')

/** A change Fix it tried, in Hindi ("Widen the Main gate from 4 m to 8 m"). */
export function fixInHindi(text: string): string {
  return (
    byRules(text, [
      [/^Widen the (.+) from ([\d.]+) m to ([\d.]+) m$/, (g, a, b) => `${name(g)} को ${a} मीटर से ${b} मीटर चौड़ा करें`],
      [
        /^Make the (.+) entry only, and add a separate exit gate ([\d.]+) m beside it$/,
        (g, m) => `${name(g)} को केवल प्रवेश के लिए रखें, और उसके ${m} मीटर बगल में निकास का अलग द्वार बनाएँ`,
      ],
      [/^Add an exit gate on the (\w+) wall$/, (s) => `${compass(s)} की दीवार पर निकास द्वार बनाएँ`],
      [
        /^Put a barrier along (.+) in front of the (.+), to keep the queue off the road$/,
        (r, g) => `${name(g)} के सामने ${name(r)} के किनारे बैरिकेड लगाएँ, ताकि कतार सड़क पर न आए`,
      ],
      [/^Move the (.+) ([\d.]+) m (\w+) along (.+)$/, (d, m, c, r) => `${name(d)} को ${name(r)} पर ${m} मीटर ${compass(c)} की ओर ले जाएँ`],
      [/^Move the (.+) (\d+) m closer to the (.+)$/, (l, m, g) => `${name(l)} को ${name(g)} के ${m} मीटर पास ले जाएँ`],
      [/^Move the (.+) (\d+) m further from the (.+)$/, (l, m, g) => `${name(l)} को ${name(g)} से ${m} मीटर दूर ले जाएँ`],
      [/^Make (.+) one-way towards the (\w+)$/, (r, c) => `${name(r)} को ${compass(c)} की ओर एकतरफ़ा करें`],
      [/^Close one lane of (.+), from (\d+) lanes to (\d+)$/, (r, a, b) => `${name(r)} की एक लेन बंद करें, ${a} लेन से ${b}`],
      [
        /^Close (.+) to cars and set people down at a shuttle stop (\d+) m from the (.+)$/,
        (r, m, g) => `${name(r)} गाड़ियों के लिए बंद करें और लोगों को ${name(g)} से ${m} मीटर दूर शटल स्टॉप पर उतारें`,
      ],
      [/^Let ([\d,]+) people a minute through the (.+), with volunteers at the gate$/, (n, g) => `${name(g)} से प्रति मिनट ${n} लोग जाने दें, द्वार पर स्वयंसेवकों के साथ`],
      [
        /^Hold people on the open ground (\w+) of (.+) \(about ([\d,]+) m²\), and let in ([\d,]+) every (\d+) minutes$/,
        (c, d, m2, size, every) => `लोगों को ${name(d)} के ${compass(c)} के खुले मैदान (लगभग ${m2} m²) में रोकें, और हर ${every} मिनट में ${size} लोगों को अंदर जाने दें`,
      ],
      [
        /^Hold people in a pen of about ([\d,]+) m² before the entrance, and let in ([\d,]+) every (\d+) minutes$/,
        (m2, size, every) => `लोगों को प्रवेश से पहले लगभग ${m2} m² के घेरे में रोकें, और हर ${every} मिनट में ${size} लोगों को अंदर जाने दें`,
      ],
      [
        /^Let people in over (.+), in steady waves, instead of a (\d+) minute rush$/,
        (over, rush) => `लोगों को ${minutesHi(over)} में लहरों में अंदर आने दें, ${rush} मिनट की भीड़-भाड़ के बजाय`,
      ],
      [/^Let people in over (.+), in steady waves, instead of (.+)$/, (over, was) => `लोगों को ${minutesHi(over)} में लहरों में अंदर आने दें, ${minutesHi(was)} के बजाय`],
    ]) ?? text
  )
}

// ------------------------------------------------------------------ barricades (barricades.ts)

const minutesN = (n: string) => `${n} मिनट`

/** A barricade's reason in Hindi, with what the simulator checked when it says so. */
export function barricadeInHindi(reason: string): string {
  const checked = /^(.*?)\s*Checked in the simulator: (.+)$/.exec(reason.trim())
  const head = checked ? checked[1].trim() : reason.trim()
  const body =
    byRules(head, [
      [/^Keeps people coming in apart from people leaving$/, () => 'आने वालों को जाने वालों से अलग रखता है'],
      [/^Queue line so people wait in single file instead of pushing at the front$/, () => 'कतार की रेखा, ताकि लोग आगे धक्का देने के बजाय एक-एक करके रुकें'],
      [/^Brings people to one crossing point where a volunteer stops cars$/, () => 'लोगों को सड़क पार करने की एक जगह पर लाता है, जहाँ स्वयंसेवक गाड़ियाँ रोकता है'],
    ]) ?? fixInHindi(head)
  if (!checked) return body
  const what =
    byRules(checked[2], [
      [
        /^with these in place the crowd spends (\d+) minutes? at crush risk, against (\d+) minutes? without\.$/,
        (a, b) => `इनके साथ भीड़ ${minutesN(a)} दबने के जोखिम में रहती है, इनके बिना ${minutesN(b)}।`,
      ],
      [
        /^with these in place the busiest spot reaches ([\d.]+) people per m², against ([\d.]+) without\.$/,
        (a, b) => `इनके साथ सबसे भीड़ वाली जगह पर ${a} लोग प्रति m², इनके बिना ${b}।`,
      ],
    ]) ?? checked[2]
  return `${body}। सिमुलेटर में जाँचा: ${what}`
}

// ------------------------------------------------------------------ the timeline (eventPlan.ts)

const READY = /\. Have every volunteer in place before this$/
const READY_HI = '। इससे पहले हर स्वयंसेवक अपनी जगह पर हो'

/** A timeline line in Hindi ("Parking A full: send cars to Parking B"). */
export function timelineInHindi(text: string): string {
  const ready = READY.test(text.trim())
  const t = text.trim().replace(READY, '')
  const hi = byRules(t, [
    [/^Busiest arrivals: about ([\d,]+) people in 5 minutes$/, (n) => `सबसे ज़्यादा लोग आते हैं: 5 मिनट में लगभग ${n} लोग`],
    [/^(.+) full: send cars to (.+)$/, (a, b) => `${a} भर गई: गाड़ियाँ ${b} भेजें`],
    [/^(.+) full: no parking left, turn cars away$/, (a) => `${a} भर गई: अब पार्किंग नहीं बची, गाड़ियाँ लौटाएँ`],
    [/^Crush risk near (.+): pause entry and let people in in batches$/, (p) => `${p} के पास दबने का जोखिम: प्रवेश रोकें और लोगों को टुकड़ियों में अंदर जाने दें`],
    [/^Crowded near (.+): keep people moving and watch the gate$/, (p) => `${p} के पास भीड़: लोगों को चलते रहने दें और द्वार पर नज़र रखें`],
    [
      /^(.+) full at ([\d,]+) people: shut the gates and turn people back on the approach roads$/,
      (p, n) => `${name(p)} ${n} लोगों पर भर गया: द्वार बंद करें और आने वाले रास्तों पर लोगों को लौटाएँ`,
    ],
    [/^Everyone is in$/, () => 'सब अंदर आ गए'],
    [/^Everyone is out$/, () => 'सब बाहर निकल गए'],
  ])
  return hi === null ? text : hi + (ready ? READY_HI : '')
}

// ------------------------------------------------------------------ dates

const DAYS_HI = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार']
const MONTHS_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर']

/** "2026-12-31" as "गुरुवार, 31 दिसंबर 2026". Anything else gives "". */
export function formatEventDateHindi(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return ''
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return ''
  return `${DAYS_HI[date.getUTCDay()]}, ${d} ${MONTHS_HI[mo - 1]} ${y}`
}
