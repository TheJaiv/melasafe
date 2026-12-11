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

// ---------------------------------------------------------------- Pushkar demo venue (B08)
// The real demo venue (DECISIONS.md, H03): Brahma Temple, Pushkar, Rajasthan, during the Pushkar Mela.
// Traced from OpenStreetMap (c) OpenStreetMap contributors, ODbL: the temple compound (way 437313349)
// becomes the wall, its north notch (the entrance steps) the one gate, way 437267147 a stall block,
// way 1167671005 the parking ground. Roads are the car roads within about 0.6 km (car-free lanes left
// out), split where they meet. Origin = the Brahma Temple node, so x/y are metres from the temple.
// `exampleTemple` above stays as it is because lane A's tests use it.

export const pushkarTemple: Layout = {
  version: 1,
  name: 'Brahma Temple, Pushkar Mela',
  origin: { lat: 26.4873527, lng: 74.5488305 },
  walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } },
  elements: [
    // Compound wall, open only at the north steps.
    { id: 'wall-compound', kind: 'wall', points: [{ x: 8.2, y: 16.4 }, { x: 22.2, y: 18.6 }, { x: 23.8, y: 18.8 }, { x: 22.9, y: 30.3 }, { x: 39.3, y: 31.1 }, { x: 40.2, y: 19.6 }, { x: 45.9, y: 19.4 }, { x: 46.1, y: 15.6 }, { x: 49.1, y: 16.1 }, { x: 49.7, y: 13.2 }, { x: 54.6, y: 13.8 }, { x: 54.9, y: 9.8 }, { x: 55.3, y: 4.9 }, { x: 49.6, y: 3.2 }, { x: 49.5, y: 1.3 }, { x: 41, y: -2.8 }, { x: 40.5, y: -1.2 }, { x: 30.9, y: -3.9 }, { x: 32.8, y: -8.2 }, { x: 32.2, y: -10.7 }, { x: 28.5, y: -12.9 }, { x: 25.3, y: -14.6 }, { x: 25.7, y: -17.6 }, { x: 17.6, y: -19.8 }, { x: 15.4, y: -23 }, { x: 11.7, y: -20.8 }, { x: -3.7, y: -25.4 }, { x: -6.1, y: -27.9 }, { x: -2.8, y: -37.7 }, { x: -8.9, y: -40.9 }, { x: -11.1, y: -34.4 }, { x: -15.2, y: -35.9 }, { x: -16.2, y: -32.3 }, { x: -11.9, y: -31 }, { x: -16.3, y: -12.4 }, { x: -25.8, y: -14.6 }, { x: -26.1, y: -10.3 }, { x: -17.2, y: -5.2 }, { x: -16.8, y: 10.1 }, { x: -12.7, y: 9.9 }, { x: 3.2, y: 15.1 }], label: 'Temple compound' },
    { id: 'gate-steps', kind: 'gate', role: 'both', width: 4, points: [{ x: 3.2, y: 15.1 }, { x: 8.2, y: 16.4 }], label: 'Main steps (north)' },
    // Darshan is a queue (A21): 40 people a minute is an ASSUMPTION (about one person every 1.5 s
    // through the sanctum), not a count; see DECISIONS.md.
    { id: 'target-sanctum', kind: 'target', throughputPerMin: 40, points: [{ x: 0, y: -6 }, { x: 14, y: -6 }, { x: 14, y: 0 }, { x: 0, y: 0 }], label: 'Sanctum (darshan)' },
    { id: 'stall-se-block', kind: 'stall', points: [{ x: 38.9, y: -4.3 }, { x: 53, y: 2.4 }, { x: 56.8, y: -4.4 }, { x: 60.9, y: -12 }, { x: 46.2, y: -17.7 }, { x: 47, y: -19.9 }, { x: 31.4, y: -27 }, { x: 25.9, y: -14.6 }, { x: 40.1, y: -10 }], label: 'Shops south-east of the temple' },
    { id: 'parking-ground', kind: 'parking', capacity: 200, points: [{ x: -127.3, y: 19.6 }, { x: -71.1, y: 27.5 }, { x: -71.4, y: -14 }, { x: -81.6, y: -27.9 }, { x: -92.1, y: -23.6 }, { x: -103.1, y: -22.7 }, { x: -116.3, y: -28.4 }], label: 'Parking ground' },
    { id: 'dropoff-temple-road', kind: 'dropoff', roadId: 'r209816501-1', points: [{ x: -30.2, y: 15.1 }], label: 'Drop-off on the temple road' },
    { id: 'spawn-ghats', kind: 'spawn', points: [{ x: 130, y: 17 }], label: 'From the ghats (Brahma Temple Road, no cars)' },
    { id: 'spawn-market', kind: 'spawn', points: [{ x: 45, y: 120 }], label: 'From the market' },
    { id: 'spawn-parking', kind: 'spawn', points: [{ x: -65, y: -20 }], label: 'From the parking ground' },
  ],
  roads: {
    nodes: [
      { id: 'n1', p: { x: 170.4, y: 624.4 }, edge: true },
      { id: 'n2', p: { x: 47.1, y: 91.4 } },
      { id: 'n3', p: { x: 53.3, y: 46.4 } },
      { id: 'n4', p: { x: -76.6, y: -33.3 } },
      { id: 'n5', p: { x: -89.6, y: -52.1 } },
      { id: 'n6', p: { x: -138.6, y: -413 } },
      { id: 'n7', p: { x: -194.9, y: -525.6 }, edge: true },
      { id: 'n8', p: { x: 202.9, y: 32.8 }, edge: true },
      { id: 'n9', p: { x: 155.8, y: -32.5 } },
      { id: 'n10', p: { x: 90.2, y: -112.5 } },
      { id: 'n11', p: { x: 147.3, y: 21.1 } },
      { id: 'n12', p: { x: 56.7, y: 93.3 } },
      { id: 'n13', p: { x: -153.8, y: -180.6 }, edge: true },
      { id: 'n14', p: { x: -434.3, y: -82.9 }, edge: true },
      { id: 'n15', p: { x: 137, y: -202.9 }, edge: true },
      { id: 'n16', p: { x: 57, y: 156.1 } },
      { id: 'n17', p: { x: 188.3, y: -90.9 }, edge: true },
    ],
    segments: [
      { id: 'r209816474-1', from: 'n1', to: 'n2', points: [{ x: 170.4, y: 624.4 }, { x: 160.6, y: 614.9 }, { x: 147.4, y: 609.6 }, { x: 119.6, y: 599.6 }, { x: 100.4, y: 566.1 }, { x: 90, y: 546.1 }, { x: 46.6, y: 463.4 }, { x: 20.6, y: 419.9 }, { x: 7.1, y: 398.9 }, { x: -2.4, y: 385.2 }, { x: -20.3, y: 360.1 }, { x: -66.7, y: 288.9 }, { x: -85.6, y: 256.1 }, { x: -105.2, y: 236.1 }, { x: -145, y: 201.3 }, { x: -156.2, y: 193.3 }, { x: -161, y: 188.5 }, { x: -152, y: 171.8 }, { x: -147.3, y: 167.4 }, { x: -138, y: 165.4 }, { x: -120, y: 162.5 }, { x: -104.2, y: 161.3 }, { x: -82.2, y: 160.1 }, { x: -51.2, y: 157.8 }, { x: 1.2, y: 153.4 }, { x: 26.7, y: 152.8 }, { x: 35.5, y: 152.9 }, { x: 36.4, y: 148.1 }, { x: 44.4, y: 110.9 }, { x: 47.1, y: 91.4 }], lanes: 1, oneway: false, kind: 'residential', name: 'Brahma Temple Road' },
      { id: 'r209816474-2', from: 'n2', to: 'n3', points: [{ x: 47.1, y: 91.4 }, { x: 53.3, y: 46.4 }], lanes: 1, oneway: false, kind: 'residential', name: 'Brahma Temple Road' },
      { id: 'r209816501-1', from: 'n3', to: 'n4', points: [{ x: 53.3, y: 46.4 }, { x: 26.9, y: 38.5 }, { x: 4.8, y: 32.2 }, { x: -7.7, y: 27.8 }, { x: -19.8, y: 22.3 }, { x: -30.2, y: 15.1 }, { x: -43.7, y: 1.3 }, { x: -64.2, y: -18.9 }, { x: -76.6, y: -33.3 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r209816501-2', from: 'n4', to: 'n5', points: [{ x: -76.6, y: -33.3 }, { x: -86.2, y: -47.1 }, { x: -89.6, y: -52.1 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r209816501-3', from: 'n5', to: 'n6', points: [{ x: -89.6, y: -52.1 }, { x: -102.7, y: -95.1 }, { x: -109.9, y: -129.3 }, { x: -114.5, y: -148.9 }, { x: -118.1, y: -177.2 }, { x: -123.4, y: -214.1 }, { x: -129.3, y: -251.4 }, { x: -130.9, y: -279.1 }, { x: -131.9, y: -306 }, { x: -129.3, y: -342 }, { x: -130.2, y: -364.2 }, { x: -132, y: -385.2 }, { x: -138.6, y: -413 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r209816501-4', from: 'n6', to: 'n7', points: [{ x: -138.6, y: -413 }, { x: -141.1, y: -418 }, { x: -169.3, y: -471.4 }, { x: -180.2, y: -492.3 }, { x: -194.9, y: -525.6 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r229161705-1', from: 'n8', to: 'n9', points: [{ x: 202.9, y: 32.8 }, { x: 205.8, y: 21.5 }, { x: 204.2, y: 16.9 }, { x: 202.7, y: 14.6 }, { x: 190.3, y: 6.2 }, { x: 185.3, y: 0.7 }, { x: 180, y: -5.1 }, { x: 155.8, y: -32.5 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r229161705-2', from: 'n9', to: 'n10', points: [{ x: 155.8, y: -32.5 }, { x: 150, y: -39.1 }, { x: 118.7, y: -76.4 }, { x: 90.2, y: -112.5 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r229161705-3', from: 'n10', to: 'n6', points: [{ x: 90.2, y: -112.5 }, { x: 59, y: -157.4 }, { x: 34.1, y: -197.1 }, { x: 26.2, y: -214.2 }, { x: 10, y: -244.4 }, { x: -8.3, y: -273 }, { x: -18.8, y: -292 }, { x: -41.4, y: -321 }, { x: -67.8, y: -348.5 }, { x: -100.9, y: -376.6 }, { x: -112, y: -387.4 }, { x: -115.7, y: -391 }, { x: -135.6, y: -411.3 }, { x: -138.6, y: -413 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r229161728-1', from: 'n11', to: 'n12', points: [{ x: 147.3, y: 21.1 }, { x: 144.5, y: 26.7 }, { x: 138.6, y: 38.3 }, { x: 131.3, y: 46.8 }, { x: 123.3, y: 52.5 }, { x: 111.9, y: 58.2 }, { x: 87.1, y: 70.3 }, { x: 80.4, y: 73.4 }, { x: 73.8, y: 78.6 }, { x: 64.2, y: 88.9 }, { x: 60.1, y: 92.3 }, { x: 56.7, y: 93.3 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r229161728-2', from: 'n12', to: 'n2', points: [{ x: 56.7, y: 93.3 }, { x: 47.1, y: 91.4 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r926501288-1', from: 'n13', to: 'n5', points: [{ x: -153.8, y: -180.6 }, { x: -146.9, y: -134.1 }, { x: -142.9, y: -120.2 }, { x: -137.9, y: -110 }, { x: -122.6, y: -94.6 }, { x: -89.6, y: -52.1 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r926501289-1', from: 'n14', to: 'n4', points: [{ x: -434.3, y: -82.9 }, { x: -302.3, y: -81 }, { x: -292.8, y: -79 }, { x: -285.8, y: -76 }, { x: -272.7, y: -66.8 }, { x: -261.8, y: -61 }, { x: -233.2, y: -57.9 }, { x: -214.7, y: -56.1 }, { x: -194.4, y: -53.8 }, { x: -150.9, y: -50.1 }, { x: -136.5, y: -46.1 }, { x: -112.1, y: -33.2 }, { x: -101.2, y: -29.4 }, { x: -93.3, y: -29.5 }, { x: -76.6, y: -33.3 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r926513859-1', from: 'n15', to: 'n10', points: [{ x: 137, y: -202.9 }, { x: 133.8, y: -185.5 }, { x: 130.1, y: -175.6 }, { x: 122.6, y: -160.1 }, { x: 114.4, y: -144.6 }, { x: 103, y: -129.8 }, { x: 90.2, y: -112.5 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r1484319485-1', from: 'n16', to: 'n12', points: [{ x: 57, y: 156.1 }, { x: 57.3, y: 120.3 }, { x: 56.7, y: 93.3 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r1484889090-1', from: 'n9', to: 'n17', points: [{ x: 155.8, y: -32.5 }, { x: 188.3, y: -90.9 }], lanes: 1, oneway: false, kind: 'residential' },
    ],
  },
}

/** Kartik Purnima morning: an estimate, not a count (see DECISIONS.md). About 200,000 are said to bathe
 * at dawn; this is the slice that walks up to the temple in the 2 hours after the dip. */
export const kartikPurnimaMorning: Scenario = {
  name: 'Kartik Purnima morning',
  mode: 'rush',
  walkers: 5000,
  cars: 300,
  twoWheelers: 400,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 120,
  durationMin: 150,
  seed: 42,
  startClock: '05:00', // the bathing and darshan rush starts before dawn
}
