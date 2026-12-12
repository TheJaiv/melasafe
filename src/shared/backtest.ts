import type { Layout, LayoutElement, Scenario, Vec2 } from './types'

// D03 back-test: an APPROXIMATE RECONSTRUCTION FROM PUBLIC REPORTS of the foot-overbridge between
// Elphinstone Road (now Prabhadevi) and Parel stations, Mumbai, on the morning of 29 September 2017.
// Sources and every assumption: docs/backtest.md. Schematic, not traced from a map: the deck size and
// the exit-stair width are from reports; the platforms and where their stairs join the deck are assumptions.
//
// From reports:
//   - the bridge deck is 5 m wide and 32 m long, with two exits, north and south, at the place of the
//     incident (Western Railway statement);
//   - each of those two exits is 2.1 m wide (The Week);
//   - four trains arrived at about the same time, in heavy rain, around 10:30 in the morning rush.
// The run is "everyone leaves at once": the passengers start on the platforms, as when four trains
// unload together, and walk up onto the deck and down the two exit stairs to the road.
//
// x grows east, y grows north, metres from the middle of the deck.

const DECK_W = 5 // reported
const DECK_L = 32 // reported
const EXIT_STAIR_W = 2.1 // reported
const STAIR_LEN = 10 // ASSUMPTION: plan length of a flight of stairs
const PLATFORM_STAIR_W = 3 // ASSUMPTION
const PLATFORM_W = 4 // ASSUMPTION: the part of each platform people walk along to these stairs
const PLATFORM_L = 180 // ASSUMPTION: a 12-car train is about 240 m; most of its length feeds this bridge
const PLATFORM_X = [-12, -5, 2] // ASSUMPTION: three platforms with stairs up to the deck

const halfW = DECK_W / 2
const halfL = DECK_L / 2
const EXIT_EAST = 14.1 // ASSUMPTION: the exits are near the east end of the deck; a wider flight grows westwards
const platformTop = -halfW - STAIR_LEN

const wall = (id: string, points: Vec2[], label?: string): LayoutElement => ({ id, kind: 'wall', points, ...(label ? { label } : {}) })

/** South wall of the deck, with gaps where the platform stairs and the south exit join it. */
function southWall(stairWallW: number, stairWallE: number): LayoutElement[] {
  const gaps = [...PLATFORM_X.map((c) => [c - PLATFORM_STAIR_W / 2, c + PLATFORM_STAIR_W / 2]), [stairWallW, stairWallE]].sort((a, b) => a[0] - b[0])
  const out: LayoutElement[] = []
  let from = -halfL
  for (const [a, b] of gaps) {
    out.push(wall(`deck-south-${out.length + 1}`, [{ x: from, y: -halfW }, { x: a, y: -halfW }]))
    from = b
  }
  out.push(wall(`deck-south-${out.length + 1}`, [{ x: from, y: -halfW }, { x: halfL, y: -halfW }]))
  return out
}

/** A platform: its stairs up to the deck, and a closed strip below where the passengers stand. */
function platform(cx: number, i: number): LayoutElement[] {
  const s0 = cx - PLATFORM_STAIR_W / 2
  const s1 = cx + PLATFORM_STAIR_W / 2
  const p0 = cx - PLATFORM_W / 2
  const p1 = cx + PLATFORM_W / 2
  const bottom = platformTop - PLATFORM_L
  return [
    wall(`platform-${i}-stairs-w`, [{ x: s0, y: -halfW }, { x: s0, y: platformTop }, { x: p0, y: platformTop }]),
    wall(`platform-${i}-stairs-e`, [{ x: s1, y: -halfW }, { x: s1, y: platformTop }, { x: p1, y: platformTop }]),
    wall(`platform-${i}-edges`, [{ x: p0, y: platformTop }, { x: p0, y: bottom }, { x: p1, y: bottom }, { x: p1, y: platformTop }], `Platform ${i}`),
    {
      id: `platform-${i}`,
      kind: 'target',
      points: [{ x: p0, y: platformTop - 1 }, { x: p1, y: platformTop - 1 }, { x: p1, y: bottom }, { x: p0, y: bottom }],
      label: `Platform ${i} (train passengers)`,
    },
  ]
}

/** The bridge with both exit stairs `exitW` metres wide (2.1 m as reported). */
function bridge(exitW: number, name: string): Layout {
  // The stair side walls sit just outside the opening, so on the 1 m grid a 2.1 m flight is 2 cells (2 m)
  // wide; walls on the opening's edges would leave a single 1 m lane.
  const stairWallW = EXIT_EAST - exitW - 0.1
  const stairWallE = EXIT_EAST + 0.1
  return {
    version: 1,
    name,
    // Approximate position of Elphinstone Road (Prabhadevi) station; the layout is shown as a plan.
    origin: { lat: 19.0086, lng: 72.8356 },
    walkArea: { min: { x: -30, y: platformTop - PLATFORM_L - 5 }, max: { x: 30, y: 25 } },
    elements: [
      wall('deck-north-w', [{ x: -halfL, y: halfW }, { x: stairWallW, y: halfW }], 'Bridge deck, 5 m by 32 m'),
      wall('deck-north-e', [{ x: stairWallE, y: halfW }, { x: halfL, y: halfW }]),
      wall('deck-west', [{ x: -halfL, y: -halfW }, { x: -halfL, y: halfW }]),
      wall('deck-east', [{ x: halfL, y: -halfW }, { x: halfL, y: halfW }]),
      ...southWall(stairWallW, stairWallE),
      ...PLATFORM_X.flatMap((cx, i) => platform(cx, i + 1)),
      // The two exits down to the road (2.1 m as reported); reaching the foot of either counts as out.
      wall('exit-north-w', [{ x: stairWallW, y: halfW }, { x: stairWallW, y: halfW + STAIR_LEN }]),
      wall('exit-north-e', [{ x: stairWallE, y: halfW }, { x: stairWallE, y: halfW + STAIR_LEN }]),
      wall('exit-south-w', [{ x: stairWallW, y: -halfW }, { x: stairWallW, y: -halfW - STAIR_LEN }]),
      wall('exit-south-e', [{ x: stairWallE, y: -halfW }, { x: stairWallE, y: -halfW - STAIR_LEN }]),
      { id: 'exit-north', kind: 'gate', role: 'exit', width: exitW, points: [{ x: stairWallW, y: halfW + STAIR_LEN }, { x: stairWallE, y: halfW + STAIR_LEN }], label: `North exit stairs to the road (${exitW} m)` },
      { id: 'exit-south', kind: 'gate', role: 'exit', width: exitW, points: [{ x: stairWallW, y: -halfW - STAIR_LEN }, { x: stairWallE, y: -halfW - STAIR_LEN }], label: `South exit stairs to the road (${exitW} m)` },
    ],
    roads: { nodes: [], segments: [] },
  }
}

export const elphinstoneBridge: Layout = bridge(EXIT_STAIR_W, 'Elphinstone Road foot-overbridge, 2017 (approximate reconstruction)')

/** The same day with the precaution the Western Railway inquiry recommended, widening the staircase: both exit
 * stairs doubled to 4.2 m (ASSUMPTION: how much wider; the inquiry gave no figure). */
export const elphinstoneWiderStairs: Layout = bridge(2 * EXIT_STAIR_W, 'Elphinstone Road foot-overbridge, exit stairs doubled to 4.2 m (reconstruction)')

export const elphinstoneMorning: Scenario = {
  name: 'Four trains unload in the rain, 29 Sep 2017 (reconstruction)',
  mode: 'exit-all',
  walkers: 3000, // ASSUMPTION: about 750 people from each of four trains leave by this bridge
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 1, // no cars; 1 is the app's smallest value
  arrivalStartMin: 0,
  arrivalEndMin: 0,
  durationMin: 30,
  seed: 2017,
  startClock: '10:15', // ASSUMPTION: the trains unload at the start; reports put the crush around 10:30
}

/** What the public reports say happened, for comparing with the run. */
export const elphinstoneReported = {
  place: 'the staircase of the foot-overbridge, where people coming off the trains met people sheltering from the rain',
  time: 'around 10:30 in the morning rush',
  /** Where the reports place it, in this layout's metres: the head of the exit stairs. */
  at: { x: EXIT_EAST - EXIT_STAIR_W / 2, y: 0 },
}

/** Holding people on the platforms (A23's holding-area rule, not tuned here): let up (safe limit / 5 min) a minute,
 * in batches every 5 minutes, rounded to 5, which is a batch of about the safe limit. The run is long enough to
 * release a crowd 20% bigger, for the range runs. */
export function heldOnPlatforms(scenario: Scenario, safeLimit: number): Scenario {
  const everyMin = 5
  const size = Math.max(5, Math.round(((safeLimit / 5) * everyMin) / 5) * 5)
  return { ...scenario, name: `${scenario.name}, held on the platforms`, releaseBatch: { size, everyMin }, durationMin: scenario.durationMin + Math.ceil((scenario.walkers * 1.2) / size) * everyMin }
}

/** The runs (D03), as `simulateRange` (8 runs: seeds, and the crowd 20% smaller or larger) and `safeLimit` give
 * them on the current engine. `backtest.test.ts` re-runs them, so these numbers fail the build if they drift. */
export const elphinstoneResults = {
  crowd: 3000,
  asItHappened: { runs: 8, crushRuns: 8, minutesAtCrushRisk: [10.1, 15.1], worst: 'the exit stairs', firstCrushMin: 0.8, safeLimit: 161 },
  withPrecautions: {
    precaution: 'both exit stairs doubled to 4.2 m, as the inquiry recommended (widen the staircase)',
    runs: 8,
    crushRuns: 8,
    minutesAtCrushRisk: [5.1, 8.0],
    worst: 'the platform stairs',
    safeLimit: 724,
  },
  /** People held on the platforms and let up in batches (A23's rule), with the stairs as built. */
  held: { batch: 160, everyMin: 5, runs: 8, crushRuns: 8, minutesAtCrushRisk: [1.6, 3.9], allOffMin: [72.9, 111.8] },
  /** Both precautions: wider stairs and people held on the platforms. */
  heldWider: { batch: 725, everyMin: 5, runs: 8, crushRuns: 0, minutesAtCrushRisk: [0.1, 0.6], peakPerM2: 6, allOffMin: [17.9, 23.2] },
}

export const elphinstoneHeld: Scenario = heldOnPlatforms(elphinstoneMorning, elphinstoneResults.asItHappened.safeLimit)
export const elphinstoneHeldWider: Scenario = heldOnPlatforms(elphinstoneMorning, elphinstoneResults.withPrecautions.safeLimit)
