import { exampleWithRoads, fetchExampleRoads } from '../app/exampleVenue'
import { chinnaswamyBacktest, chinnaswamyDay } from '../shared/backtestChinnaswamy'
import { elphinstoneBridge, elphinstoneHeldWider, elphinstoneMorning, elphinstoneResults, elphinstoneWiderStairs } from '../shared/backtest'
import { exampleEveningRush, exampleTemple, kartikPurnimaMorning } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import type { Layout, Scenario } from '../shared/types'
import { generateVenue, type VenueParams } from '../sim/generate'
import { kashiRecordDay, kashiVishwanathDham } from './kashiVishwanath'

// Ready-made demos for /demos (task B13). Each opens in the main app at /plan?demo=<id>.

/** B36: the Pushkar and Kashi demos run like a user's own plan: people switch to a freer gate (A36), and the map's buildings
 * block walking (src/demos/demoBuildings.ts). scripts/demo-numbers.ts measures these same scenarios. */
export const pushkarDemoScenario: Scenario = { ...kartikPurnimaMorning, spreadToFreeGates: true }
export const kashiDemoScenario: Scenario = { ...kashiRecordDay, spreadToFreeGates: true }

export interface Demo {
  id: string
  title: string
  /** One line on where the venue and the numbers come from. */
  source: string
  kind: 'real' | 'example' | 'generated'
  /** Why the street map is hidden, for venues shown as a plan (B23). */
  planNote?: string
  /** A rebuilt past disaster (C16): no guest message, no arrival slots, no WhatsApp share; a "Reported vs model" box instead. */
  backtest?: true
  scenario: Scenario
  load: () => Promise<Layout>
}

const BACKTEST_NOTE = 'Rebuilt from public reports and drawn as a plan, so the street map is hidden.'

/** A venue made by the generator (A11) from one invented event (C04). Same seed as `<eventId>-v1` in the training data. */
function generated(
  id: string,
  eventId: string,
  title: string,
  params: VenueParams,
  scenario: Omit<Scenario, 'name' | 'seed'>,
  seed: number,
): Demo {
  return {
    id,
    title,
    source: `Made-up layout from our training data (event ${eventId}, invented with Adaption). Shown as a plan, without the real map.`,
    kind: 'generated',
    planNote: 'Plan view: this venue was made by our generator, so the real map is hidden.',
    scenario: { ...scenario, name: title, seed },
    load: async () => ({ ...generateVenue(params, seed), name: `${title} (generated)` }),
  }
}

export const DEMOS: Demo[] = [
  {
    id: 'backtest-elphinstone',
    backtest: true,
    title: 'Back-test: Elphinstone Road footbridge, Mumbai, 29 Sep 2017',
    source:
      'Approximate reconstruction from public reports: a 5 m by 32 m bridge deck with two 2.1 m exit stairs, four trains unloading at once ' +
      `(${elphinstoneResults.crowd.toLocaleString('en-IN')} people, an assumption). The model puts the crush on ${elphinstoneResults.asItHappened.worst}, ` +
      `where it was reported, in ${elphinstoneResults.asItHappened.crushRuns} of ${elphinstoneResults.asItHappened.runs} runs, for ` +
      `${elphinstoneResults.asItHappened.minutesAtCrushRisk.join(' to ')} min; it says the bridge holds about ${elphinstoneResults.asItHappened.safeLimit} people leaving at once. ` +
      'Sources in docs/backtest.md. Shown as a plan.',
    kind: 'example',
    planNote: BACKTEST_NOTE,
    scenario: elphinstoneMorning,
    load: async () => elphinstoneBridge,
  },
  {
    id: 'backtest-elphinstone-wider',
    backtest: true,
    title: 'Back-test, the same day with wider exit stairs',
    source:
      `With ${elphinstoneResults.withPrecautions.precaution}: crush risk for ${elphinstoneResults.withPrecautions.minutesAtCrushRisk.join(' to ')} min ` +
      `(${elphinstoneResults.withPrecautions.crushRuns} of ${elphinstoneResults.withPrecautions.runs} runs), worst on ${elphinstoneResults.withPrecautions.worst}; ` +
      `the bridge holds about ${elphinstoneResults.withPrecautions.safeLimit}. The model suggests the risk might have been lower, not gone. Shown as a plan.`,
    kind: 'example',
    planNote: BACKTEST_NOTE,
    scenario: elphinstoneMorning,
    load: async () => elphinstoneWiderStairs,
  },
  {
    id: 'backtest-elphinstone-held',
    backtest: true,
    title: 'Back-test, the same day with wider stairs and people held on the platforms',
    source:
      `Both precautions: the exit stairs doubled to 4.2 m, and passengers held on the platforms and let up ${elphinstoneResults.heldWider.batch} at a time ` +
      `every ${elphinstoneResults.heldWider.everyMin} minutes (A23's holding rule). Crush risk for a minute or more in ${elphinstoneResults.heldWider.crushRuns} of ` +
      `${elphinstoneResults.heldWider.runs} runs (brief moments only, ${elphinstoneResults.heldWider.minutesAtCrushRisk.join(' to ')} min in all); everyone off the platforms in ` +
      `${Math.round(elphinstoneResults.heldWider.allOffMin[0])} to ${Math.round(elphinstoneResults.heldWider.allOffMin[1])} min. Holding alone, with the stairs as built: ` +
      `${elphinstoneResults.held.minutesAtCrushRisk.join(' to ')} min of crush risk in ${elphinstoneResults.held.crushRuns} of ${elphinstoneResults.held.runs} runs, and ` +
      `${Math.round(elphinstoneResults.held.allOffMin[0])} to ${Math.round(elphinstoneResults.held.allOffMin[1])} min to clear. The model suggests the risk might have been lower. Shown as a plan.`,
    kind: 'example',
    planNote: BACKTEST_NOTE,
    scenario: elphinstoneHeldWider,
    load: async () => elphinstoneWiderStairs,
  },
  {
    id: 'backtest-chinnaswamy',
    backtest: true,
    title: 'Back-test: Chinnaswamy Stadium, Bengaluru, 4 June 2025',
    source:
      'Approximate reconstruction on the OpenStreetMap streets of 1 June 2025: 14 gates placed from a gate map (3 m wide), ticket checks letting 30 people a minute ' +
      `through each, a stadium that takes 35,000, and ${chinnaswamyBacktest.crowd.toLocaleString('en-IN')} people arriving from 14:00 to 17:00 (all assumptions). Over 3 runs the model puts crush density at ` +
      `${chinnaswamyBacktest.setups.slowChecks.gates.length} of the ${chinnaswamyBacktest.mappedGates} gates, too many for a gate match to mean anything. It packs Link Road (4 died) from side to side, ` +
      'but not Queen\'s Road (7 died), which we assume is more than twice as wide. A big run: it takes one to three minutes on your device, and the plan ' +
      "screen's extra checks are skipped at this size. Results and limits are on /validation, with runs at the 2 to 3 lakh people who came.",
    kind: 'real',
    scenario: chinnaswamyDay,
    load: async () => (await import('./chinnaswamy.layout.json')).default as unknown as Layout,
  },
  {
    id: 'society',
    title: 'Shanti Vihar society, New Year evening (made-up)',
    source: 'A made-up housing society: 4 towers, an event lawn, 2 parking lots for 70 cars, and 120 cars coming. Shown as a plan, without the real map.',
    kind: 'example',
    planNote: 'Plan view: this is a made-up venue, so the real map is hidden.',
    scenario: newYearEvening,
    load: async () => shantiVihar,
  },
  {
    id: 'pushkar',
    title: 'Brahma Temple, Pushkar Mela',
    source: 'Real venue traced from OpenStreetMap. Kartik Purnima morning crowd is an estimate.',
    kind: 'real',
    scenario: pushkarDemoScenario,
    load: async () => exampleWithRoads(await fetchExampleRoads()),
  },
  {
    id: 'kashi-vishwanath',
    title: 'Kashi Vishwanath Dham, Varanasi: busiest 10 minutes of the record day',
    source:
      "Outline, gates and lanes traced from OpenStreetMap; 6,55,878 devotees on 27 Jan 2025 (Patrika) turned into 8,200 people in 10 minutes. " +
      'Gate widths and the peak factor are our assumptions, so this tests the tool and says nothing about the real temple. Inputs in docs/kashi-vishwanath.md.',
    kind: 'real',
    scenario: kashiDemoScenario,
    load: async () => kashiVishwanathDham,
  },
  {
    id: 'example-temple',
    title: 'Example temple, evening aarti',
    source: 'Simple sample temple with one gate for entry and exit, and cars dropping people at the gate. Shown as a plan, without the real map.',
    kind: 'example',
    planNote: 'Plan view: this is a simple sample temple, so the real map is hidden.',
    scenario: exampleEveningRush,
    load: async () => exampleTemple,
  },
  generated(
    'rath-yatra-temple',
    'evt-0006',
    'Rath Yatra at a temple compound, Puri',
    { template: 'temple-compound', gates: 2, gateWidthM: 3, stalls: 15, roadPattern: 'single-road', parkingLots: 2 },
    { mode: 'rush', walkers: 8000, cars: 200, twoWheelers: 1500, peoplePerCar: 4, arrivalStartMin: 0, arrivalEndMin: 120, durationMin: 180 },
    1124083818,
  ),
  generated(
    'durga-visarjan-ground',
    'evt-0003',
    'Durga Visarjan on a community ground',
    { template: 'mela-ground', gates: 3, gateWidthM: 5, stalls: 35, roadPattern: 'grid', parkingLots: 3 },
    { mode: 'rush', walkers: 6000, cars: 400, twoWheelers: 800, peoplePerCar: 4, arrivalStartMin: 0, arrivalEndMin: 120, durationMin: 180 },
    1174416675,
  ),
  generated(
    'durga-puja-lane',
    'evt-0040',
    'Durga Puja pandal in a Kolkata lane',
    { template: 'lane-pandal', gates: 2, gateWidthM: 4.5, stalls: 8, roadPattern: 'crossroads', parkingLots: 1 },
    { mode: 'rush', walkers: 5000, cars: 100, twoWheelers: 50, peoplePerCar: 4, arrivalStartMin: 0, arrivalEndMin: 60, durationMin: 120 },
    673963064,
  ),
  generated(
    'ganga-aarti-ghat',
    'evt-0078',
    'Ganga Aarti at a river ghat',
    { template: 'ghat', gates: 1, gateWidthM: 6, stalls: 15, roadPattern: 'single-road', parkingLots: 2 },
    { mode: 'rush', walkers: 8000, cars: 400, twoWheelers: 1200, peoplePerCar: 4, arrivalStartMin: 0, arrivalEndMin: 90, durationMin: 180 },
    908996825,
  ),
]

/** The cards /demos shows. The generated venues stay findable by id (old links work) but are not listed (DECISIONS 00:10, 09:45). */
export const SHOWN_DEMOS: Demo[] = DEMOS.filter((d) => d.kind !== 'generated')

/** The order of the cards (B46): the three to open first, then the rest, and the run that takes minutes last. */
const FIRST = ['pushkar', 'backtest-elphinstone', 'kashi-vishwanath']
const LAST = 'backtest-chinnaswamy'
const place = (d: Demo) => (d.id === LAST ? FIRST.length + 1 : FIRST.includes(d.id) ? FIRST.indexOf(d.id) : FIRST.length)
export const CARD_DEMOS: Demo[] = [...SHOWN_DEMOS].sort((a, b) => place(a) - place(b))

export function findDemo(id: string | null): Demo | undefined {
  return id ? DEMOS.find((d) => d.id === id) : undefined
}
