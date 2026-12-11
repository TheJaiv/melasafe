import type { Layout, Scenario } from './types'

// The demo "before" layout: a temple compound with ONE gate used for entry and
// exit, and cars dropping people right at the gate on the main road.
// Placeholder geometry in local metres until the real demo venue is picked
// (task B08 replaces `origin` and the shapes with the real place).

export const exampleTemple: Layout = {
  version: 1,
  name: 'Example temple, evening aarti',
  origin: { lat: 25.3176, lng: 82.9739 },
  walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } },
  elements: [
    // Compound wall 80 x 60 m with a 4 m gap on the south side (the gate).
    { id: 'wall-1', kind: 'wall', points: [{ x: -2, y: -20 }, { x: -40, y: -20 }, { x: -40, y: 40 }, { x: 40, y: 40 }, { x: 40, y: -20 }, { x: 2, y: -20 }] },
    { id: 'gate-main', kind: 'gate', role: 'both', width: 4, points: [{ x: -2, y: -20 }, { x: 2, y: -20 }], label: 'Main gate' },
    { id: 'target-darshan', kind: 'target', points: [{ x: -10, y: 20 }, { x: 10, y: 20 }, { x: 10, y: 35 }, { x: -10, y: 35 }], label: 'Darshan hall' },
    { id: 'stall-prasad', kind: 'stall', points: [{ x: 6, y: -30 }, { x: 18, y: -30 }, { x: 18, y: -24 }, { x: 6, y: -24 }], label: 'Prasad stalls outside the gate' },
    { id: 'dropoff-gate', kind: 'dropoff', roadId: 'road-main-2', points: [{ x: 0, y: -40 }], label: 'Drop-off at the gate' },
    { id: 'parking-1', kind: 'parking', capacity: 120, points: [{ x: 120, y: -60 }, { x: 180, y: -60 }, { x: 180, y: -100 }, { x: 120, y: -100 }], label: 'Parking ground' },
    { id: 'spawn-lane', kind: 'spawn', points: [{ x: -140, y: -42 }], label: 'Lane from the bus stand' },
  ],
  roads: {
    nodes: [
      { id: 'n-west', p: { x: -1200, y: -40 }, edge: true },
      { id: 'n-a', p: { x: -60, y: -40 } },
      { id: 'n-b', p: { x: 60, y: -40 } },
      { id: 'n-east', p: { x: 1200, y: -40 }, edge: true },
      { id: 'n-south', p: { x: 60, y: -1000 }, edge: true },
      { id: 'n-park', p: { x: 120, y: -80 } },
    ],
    segments: [
      { id: 'road-main-1', from: 'n-west', to: 'n-a', points: [{ x: -1200, y: -40 }, { x: -60, y: -40 }], lanes: 2, oneway: false, kind: 'secondary', name: 'Temple Road' },
      { id: 'road-main-2', from: 'n-a', to: 'n-b', points: [{ x: -60, y: -40 }, { x: 60, y: -40 }], lanes: 2, oneway: false, kind: 'secondary', name: 'Temple Road' },
      { id: 'road-main-3', from: 'n-b', to: 'n-east', points: [{ x: 60, y: -40 }, { x: 1200, y: -40 }], lanes: 2, oneway: false, kind: 'secondary', name: 'Temple Road' },
      { id: 'road-south', from: 'n-south', to: 'n-b', points: [{ x: 60, y: -1000 }, { x: 60, y: -40 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'road-park', from: 'n-b', to: 'n-park', points: [{ x: 60, y: -40 }, { x: 60, y: -80 }, { x: 120, y: -80 }], lanes: 1, oneway: false, kind: 'service' },
    ],
  },
}

export const exampleEveningRush: Scenario = {
  name: 'Evening aarti rush',
  mode: 'rush',
  walkers: 2500,
  cars: 300,
  twoWheelers: 400,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 60,
  durationMin: 90,
  seed: 42,
}
