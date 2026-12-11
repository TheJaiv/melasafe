import type { Layout, Scenario } from './types'

// Shanti Vihar: a MADE-UP housing society, the first demo and the test venue for the
// event plan (task C13). It is not a real place, and no real society plan goes in git:
// the repo is public and a society plan shows where people live.
//
// About 220 x 180 m inside the wall. x grows east, y grows north, metres from the middle.
//
//            Tower A    Clubhouse    Tower B
//                    [stage]
//                  Event lawn
//            Tower D               Tower C | Parking B
//                         Parking A
//   ===side gate=======main gate=========================  wall
//   -------------- Link Road (public, 2 lanes) -----------
//
// An internal service loop runs inside the wall; cars come in only by the main gate.
// The origin is an ordinary spot in Pune; the app shows this venue in plan view.

const W = 110 // half width of the compound
const H = 90 // half height
const ROAD_Y = -100 // public road, just outside the south wall
const LOOP = { x: 95, south: -70, north: 75 } // internal service loop
const MAIN_GATE_X = 40
const SIDE_GATE_X = -80

const box = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

export const shantiVihar: Layout = {
  version: 1,
  name: 'Shanti Vihar society (made-up)',
  origin: { lat: 18.5204, lng: 73.8567 },
  walkArea: { min: { x: -130, y: -115 }, max: { x: 130, y: 105 } },
  elements: [
    {
      id: 'wall-boundary',
      kind: 'wall',
      label: 'Boundary wall',
      points: [{ x: -W, y: -H }, { x: W, y: -H }, { x: W, y: H }, { x: -W, y: H }, { x: -W, y: -H }],
    },
    {
      id: 'gate-main',
      kind: 'gate',
      label: 'Main gate',
      role: 'both',
      width: 6,
      points: [{ x: MAIN_GATE_X - 3, y: -H }, { x: MAIN_GATE_X + 3, y: -H }],
    },
    {
      id: 'gate-side',
      kind: 'gate',
      label: 'Side gate (on foot)',
      role: 'both',
      width: 3,
      points: [{ x: SIDE_GATE_X - 1.5, y: -H }, { x: SIDE_GATE_X + 1.5, y: -H }],
    },
    { id: 'tower-a', kind: 'stall', label: 'Tower A', points: box(-80, 30, -55, 55) },
    { id: 'tower-b', kind: 'stall', label: 'Tower B', points: box(55, 30, 80, 55) },
    { id: 'tower-c', kind: 'stall', label: 'Tower C', points: box(55, -45, 80, -20) },
    { id: 'tower-d', kind: 'stall', label: 'Tower D', points: box(-80, -45, -55, -20) },
    { id: 'clubhouse', kind: 'stall', label: 'Clubhouse', points: box(-20, 45, 12, 62) },
    { id: 'lawn', kind: 'target', label: 'Event lawn', points: box(-20, -10, 20, 20) },
    { id: 'stage', kind: 'stall', label: 'Stage', points: box(-10, 21, 10, 27) },
    { id: 'parking-a', kind: 'parking', label: 'Parking A', capacity: 30, points: box(50, -88, 90, -74) },
    { id: 'parking-b', kind: 'parking', label: 'Parking B', capacity: 40, points: box(97, -60, 109, 0) },
    { id: 'dropoff-gate', kind: 'dropoff', label: 'Drop-off inside the main gate', roadId: 'gate-road', points: [{ x: MAIN_GATE_X, y: -80 }] },
    // Residents come down from each tower's door; guests walk in from the bus stop by the side gate.
    { id: 'spawn-tower-a', kind: 'spawn', label: 'Tower A door', points: [{ x: -67, y: 27 }] },
    { id: 'spawn-tower-b', kind: 'spawn', label: 'Tower B door', points: [{ x: 67, y: 27 }] },
    { id: 'spawn-tower-c', kind: 'spawn', label: 'Tower C door', points: [{ x: 67, y: -17 }] },
    { id: 'spawn-tower-d', kind: 'spawn', label: 'Tower D door', points: [{ x: -67, y: -17 }] },
    { id: 'spawn-bus-stop', kind: 'spawn', label: 'Guests from the bus stop', points: [{ x: SIDE_GATE_X, y: -95 }] },
  ],
  roads: {
    nodes: [
      { id: 'n-west', p: { x: -1200, y: ROAD_Y }, edge: true },
      { id: 'n-gate-out', p: { x: MAIN_GATE_X, y: ROAD_Y } },
      { id: 'n-east', p: { x: 1200, y: ROAD_Y }, edge: true },
      { id: 'n-gate-in', p: { x: MAIN_GATE_X, y: LOOP.south } },
      { id: 'n-loop-se', p: { x: LOOP.x, y: LOOP.south } },
      { id: 'n-loop-ne', p: { x: LOOP.x, y: LOOP.north } },
      { id: 'n-loop-nw', p: { x: -LOOP.x, y: LOOP.north } },
      { id: 'n-loop-sw', p: { x: -LOOP.x, y: LOOP.south } },
    ],
    segments: [
      { id: 'link-road-west', from: 'n-west', to: 'n-gate-out', points: [{ x: -1200, y: ROAD_Y }, { x: MAIN_GATE_X, y: ROAD_Y }], lanes: 2, oneway: false, kind: 'secondary', name: 'Link Road' },
      { id: 'link-road-east', from: 'n-gate-out', to: 'n-east', points: [{ x: MAIN_GATE_X, y: ROAD_Y }, { x: 1200, y: ROAD_Y }], lanes: 2, oneway: false, kind: 'secondary', name: 'Link Road' },
      { id: 'gate-road', from: 'n-gate-out', to: 'n-gate-in', points: [{ x: MAIN_GATE_X, y: ROAD_Y }, { x: MAIN_GATE_X, y: LOOP.south }], lanes: 1, oneway: false, kind: 'service', name: 'Main gate drive' },
      { id: 'loop-south-east', from: 'n-gate-in', to: 'n-loop-se', points: [{ x: MAIN_GATE_X, y: LOOP.south }, { x: LOOP.x, y: LOOP.south }], lanes: 1, oneway: false, kind: 'service', name: 'Inner loop' },
      { id: 'loop-east', from: 'n-loop-se', to: 'n-loop-ne', points: [{ x: LOOP.x, y: LOOP.south }, { x: LOOP.x, y: LOOP.north }], lanes: 1, oneway: false, kind: 'service', name: 'Inner loop' },
      { id: 'loop-north', from: 'n-loop-ne', to: 'n-loop-nw', points: [{ x: LOOP.x, y: LOOP.north }, { x: -LOOP.x, y: LOOP.north }], lanes: 1, oneway: false, kind: 'service', name: 'Inner loop' },
      { id: 'loop-west', from: 'n-loop-nw', to: 'n-loop-sw', points: [{ x: -LOOP.x, y: LOOP.north }, { x: -LOOP.x, y: LOOP.south }], lanes: 1, oneway: false, kind: 'service', name: 'Inner loop' },
      { id: 'loop-south-west', from: 'n-loop-sw', to: 'n-gate-in', points: [{ x: -LOOP.x, y: LOOP.south }, { x: MAIN_GATE_X, y: LOOP.south }], lanes: 1, oneway: false, kind: 'service', name: 'Inner loop' },
    ],
  },
}

/** New Year evening: 400 on foot, and 120 cars for 70 spaces; guests stay, so the parking overflows. */
export const newYearEvening: Scenario = {
  name: 'New Year evening',
  mode: 'normal',
  startClock: '19:00',
  walkers: 400,
  cars: 120,
  twoWheelers: 80,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 60,
  durationMin: 150,
  seed: 7,
  // Guests stay for the party, so nearly every car needs a space (A21): 120 cars meet 70 spaces.
  dropoffShare: 0.1,
}
