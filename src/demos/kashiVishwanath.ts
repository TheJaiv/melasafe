import type { Layout, Scenario } from '../shared/types'

// Kashi Vishwanath Dham, Varanasi (task D05). Every input and where it comes from is in
// docs/kashi-vishwanath.md. In short: the outline, the two foot gates, the temple's place and the lanes
// are traced from OpenStreetMap (c) OpenStreetMap contributors, ODbL; the daily count is from Patrika;
// the gate widths, the sanctum's size and the peak factor are ASSUMPTIONS and say so there.
// Origin = the OpenStreetMap node "Kashi Vishwanath Temple" (25.3108256, 83.0105711), so x and y are
// metres from it. The walk area is 425 x 220 m, a little more than the 300 x 300 m the other demos use
// in area, because the Dham is about 410 m long.

export const kashiVishwanathDham: Layout = {
  version: 1,
  name: 'Kashi Vishwanath Dham, Varanasi',
  origin: { lat: 25.3108256, lng: 83.0105711 },
  walkArea: { min: { x: -65, y: -110 }, max: { x: 360, y: 110 } },
  elements: [
    // The Dham's outline, OpenStreetMap way 1231838841 (walls except at the two gates).
    { id: 'wall-dham', kind: 'wall', points: [{ x: 29.5, y: 59.8 }, { x: 52.0, y: 59.6 }, { x: 56.3, y: 50.3 }, { x: 142.0, y: 45.7 }, { x: 147.9, y: 35.5 }, { x: 177.3, y: 34.1 }, { x: 193.0, y: 27.3 }, { x: 247.3, y: 24.6 }, { x: 302.0, y: 28.7 }, { x: 348.0, y: 36.9 }, { x: 353.2, y: 14.6 }, { x: 327.5, y: -15.8 }, { x: 301.6, y: -5.1 }, { x: 297.9, y: -14.2 }, { x: 295.7, y: -20.5 }, { x: 290.3, y: -33.0 }, { x: 285.5, y: -44.6 }, { x: 265.1, y: -94.8 }, { x: 254.3, y: -104.4 }, { x: 240.5, y: -102.6 }, { x: 223.6, y: -100.3 }, { x: 207.7, y: -98.2 }, { x: 202.6, y: -32.7 }, { x: 146.4, y: -33.5 }, { x: 146.4, y: -41.0 }, { x: 51.5, y: -37.4 }, { x: 48.0, y: -71.2 }, { x: -11.5, y: -68.0 }, { x: -9.9, y: -28.3 }, { x: -26.8, y: -25.0 }, { x: -29.7, y: -16.4 }, { x: -56.9, y: -13.6 }, { x: -56.7, y: 93.5 }, { x: -9.9, y: 92.9 }, { x: -4.6, y: 92.8 }, { x: 30.5, y: 92.3 }, { x: 29.5, y: 59.8 }] },
    // Next-door building, OpenStreetMap way 295336827 (name as mapped). Kept only because people cannot walk through it.
    { id: 'block-gyanvapi', kind: 'stall', points: [{ x: -29.5, y: 65.3 }, { x: -0.7, y: 65.5 }, { x: -0.4, y: 26.3 }, { x: -19.7, y: 26.1 }, { x: -19.8, y: 30.5 }, { x: -29.2, y: 30.5 }], label: 'Gyanvapi Mosque (building)' },
    // Foot gates at the two mapped gate nodes. Widths are ASSUMPTIONS (6 m); roles are not mapped, so both let people in and out.
    { id: 'gate-north-west', kind: 'gate', role: 'both', width: 6, points: [{ x: -12.9, y: 93.0 }, { x: -6.9, y: 92.8 }], label: 'North-west gate (lane from Godowlia side)' },
    { id: 'gate-ganga', kind: 'gate', role: 'both', width: 6, points: [{ x: 291.5, y: -30.2 }, { x: 289.1, y: -35.8 }], label: 'Ganga Dwar side gate' },
    // The darshan area is the temple's footprint, OpenStreetMap way 1231838840 (75 x 43 m). Its rate is from the published daily
    // count over the opening hours (docs/kashi-vishwanath.md): 547 a minute on average, rounded to 550.
    { id: 'target-sanctum', kind: 'target', throughputPerMin: 550, points: [{ x: -27.7, y: 20.8 }, { x: 47, y: 19.7 }, { x: 47, y: -22 }, { x: -27.4, y: -20.6 }], label: 'Darshan area (temple footprint)' },
    { id: 'spawn-north-west', kind: 'spawn', points: [{ x: -9.7, y: 104.9 }], label: 'From the Godowlia-side lane' },
    { id: 'spawn-ganga', kind: 'spawn', points: [{ x: 301.3, y: -37.8 }], label: 'From the Ganga ghats' },
  ],
  roads: {
    nodes: [
      { id: 'n292639536', p: { x: -331.8, y: -39.3 }, edge: true },
      { id: 'n295484892', p: { x: -188.1, y: 12.4 } },
      { id: 'n2028415335', p: { x: -58.3, y: 100.0 } },
      { id: 'n2028390263', p: { x: 10.9, y: 159.6 } },
      { id: 'n292639715', p: { x: 35.7, y: 259.4 }, edge: true },
      { id: 'n2014914516', p: { x: -337.5, y: -852.3 }, edge: true },
      { id: 'n295484890', p: { x: -85.2, y: -21.1 } },
      { id: 'n4744521237', p: { x: -218.1, y: 55.8 }, edge: true },
      { id: 'n295484150', p: { x: -8.9, y: 266.5 }, edge: true },
      { id: 'n1702225601', p: { x: 65.5, y: 107.9 } },
      { id: 'n2014865963', p: { x: 151.2, y: 98.3 } },
      { id: 'n2014865964', p: { x: 187.0, y: 99.0 } },
      { id: 'n2014865960', p: { x: 58.6, y: 53.0 } },
      { id: 'n2014865958', p: { x: 150.6, y: 48.2 } },
      { id: 'n3374659530', p: { x: 488.7, y: 114.7 }, edge: true },
      { id: 'n2014865974', p: { x: 152.2, y: 132.8 } },
      { id: 'n295512658', p: { x: 296.9, y: 119.2 } },
      { id: 'n295512120', p: { x: 42.3, y: -128.0 } },
      { id: 'n2014914531', p: { x: -68.5, y: -118.9 }, edge: true },
      { id: 'n2014914533', p: { x: 44.6, y: -104.1 } },
      { id: 'n3374658259', p: { x: 119.7, y: -115.2 } },
      { id: 'n2028415328', p: { x: 36.4, y: -196.6 } },
      { id: 'n295512128', p: { x: 70.6, y: 168.3 } },
      { id: 'n3619691594', p: { x: 59.2, y: 169.5 } },
      { id: 'n3619720695', p: { x: 177.9, y: -110.2 } },
      { id: 'n3619690861', p: { x: 185.5, y: -94.2 } },
      { id: 'n3619690866', p: { x: 160.1, y: -147.2 } },
      { id: 'n3619690868', p: { x: 142.5, y: -168.4 } },
      { id: 'n3619691602', p: { x: 137.0, y: 140.2 } },
      { id: 'n3619691606', p: { x: 102.7, y: 173.8 } },
      { id: 'n3619691619', p: { x: 286.1, y: 265.7 }, edge: true },
      { id: 'n3619705578', p: { x: 196.4, y: -150.2 } },
      { id: 'n4313816640', p: { x: 71.6, y: 176.5 } },
      { id: 'n4744520150', p: { x: 1.5, y: -242.4 }, edge: true },
      { id: 'n11424996184', p: { x: 51.5, y: -37.4 } },
      { id: 'n8859595269', p: { x: -7.6, y: -99.1 } },
      { id: 'n9712985684', p: { x: 138.7, y: 171.6 } },
      { id: 'n295512222', p: { x: 79.1, y: 269.1 }, edge: true },
      { id: 'n11424996214', p: { x: -4.6, y: 92.8 } },
    ],
    segments: [
      { id: 'r26762112-1', from: 'n292639536', to: 'n295484892', points: [{ x: -331.8, y: -39.3 }, { x: -322.4, y: -27.2 }, { x: -311.9, y: -16.9 }, { x: -297.2, y: -8.7 }, { x: -280.1, y: -3.8 }, { x: -260.9, y: -2.0 }, { x: -240.5, y: -2.9 }, { x: -233.0, y: -4.7 }, { x: -224.2, y: -6.2 }, { x: -216.3, y: -4.4 }, { x: -207.6, y: -1.4 }, { x: -188.1, y: 12.4 }], lanes: 1, oneway: false, kind: 'tertiary' },
      { id: 'r26762112-2', from: 'n295484892', to: 'n2028415335', points: [{ x: -188.1, y: 12.4 }, { x: -170.0, y: 28.0 }, { x: -140.9, y: 50.3 }, { x: -109.7, y: 76.6 }, { x: -95.8, y: 89.5 }, { x: -88.0, y: 95.7 }, { x: -81.6, y: 97.8 }, { x: -72.2, y: 98.6 }, { x: -58.3, y: 100.0 }], lanes: 1, oneway: false, kind: 'tertiary' },
      { id: 'r26762112-3', from: 'n2028415335', to: 'n2028390263', points: [{ x: -58.3, y: 100.0 }, { x: -46.5, y: 101.2 }, { x: -26.5, y: 105.8 }, { x: -15.6, y: 109.0 }, { x: -10.2, y: 113.4 }, { x: -5.1, y: 120.9 }, { x: 0.8, y: 133.6 }, { x: 10.9, y: 159.6 }], lanes: 1, oneway: false, kind: 'tertiary' },
      { id: 'r26762112-4', from: 'n2028390263', to: 'n292639715', points: [{ x: 10.9, y: 159.6 }, { x: 20.3, y: 176.6 }, { x: 27.4, y: 192.2 }, { x: 32.2, y: 205.7 }, { x: 34.3, y: 217.2 }, { x: 34.9, y: 234.9 }, { x: 35.4, y: 249.3 }, { x: 35.7, y: 259.4 }], lanes: 1, oneway: false, kind: 'tertiary' },
      { id: 'r26964769-1', from: 'n2014914516', to: 'n295484890', points: [{ x: -337.5, y: -852.3 }, { x: -336.8, y: -846.5 }, { x: -334.9, y: -835.4 }, { x: -333.4, y: -826.8 }, { x: -326.5, y: -798.4 }, { x: -314.4, y: -753.0 }, { x: -305.1, y: -734.0 }, { x: -302.2, y: -728.1 }, { x: -298.0, y: -719.5 }, { x: -282.5, y: -682.2 }, { x: -263.9, y: -659.7 }, { x: -245.5, y: -631.6 }, { x: -241.7, y: -627.4 }, { x: -237.1, y: -624.7 }, { x: -225.5, y: -616.9 }, { x: -220.8, y: -614.0 }, { x: -216.4, y: -610.4 }, { x: -211.8, y: -606.0 }, { x: -207.2, y: -599.6 }, { x: -199.8, y: -584.5 }, { x: -182.2, y: -554.3 }, { x: -154.5, y: -514.9 }, { x: -146.4, y: -504.6 }, { x: -139.5, y: -495.1 }, { x: -135.1, y: -487.6 }, { x: -132.2, y: -479.7 }, { x: -122.3, y: -440.3 }, { x: -119.4, y: -414.8 }, { x: -119.5, y: -397.5 }, { x: -119.9, y: -383.3 }, { x: -119.8, y: -375.7 }, { x: -118.9, y: -366.1 }, { x: -117.4, y: -358.6 }, { x: -117.6, y: -351.1 }, { x: -119.9, y: -337.6 }, { x: -122.2, y: -323.5 }, { x: -122.9, y: -316.3 }, { x: -122.6, y: -285.2 }, { x: -120.6, y: -226.3 }, { x: -119.3, y: -209.5 }, { x: -119.7, y: -191.8 }, { x: -122.0, y: -170.8 }, { x: -121.9, y: -162.0 }, { x: -121.0, y: -152.8 }, { x: -118.7, y: -138.6 }, { x: -116.1, y: -126.8 }, { x: -100.0, y: -77.2 }, { x: -85.2, y: -21.1 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r26965212-1', from: 'n4744521237', to: 'n295484150', points: [{ x: -218.1, y: 55.8 }, { x: -190.9, y: 88.5 }, { x: -178.3, y: 102.0 }, { x: -160.3, y: 116.1 }, { x: -140.4, y: 126.8 }, { x: -116.5, y: 133.2 }, { x: -85.6, y: 139.0 }, { x: -72.5, y: 143.8 }, { x: -52.0, y: 153.6 }, { x: -43.3, y: 158.7 }, { x: -35.0, y: 166.5 }, { x: -29.1, y: 175.3 }, { x: -25.1, y: 188.7 }, { x: -19.3, y: 213.6 }, { x: -8.9, y: 266.5 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r190883935-1', from: 'n1702225601', to: 'n2014865963', points: [{ x: 65.5, y: 107.9 }, { x: 103.2, y: 100.5 }, { x: 151.2, y: 98.3 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r190883935-2', from: 'n2014865963', to: 'n2014865964', points: [{ x: 151.2, y: 98.3 }, { x: 187.0, y: 99.0 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r190883938-1', from: 'n2014865960', to: 'n2014865958', points: [{ x: 58.6, y: 53.0 }, { x: 150.6, y: 48.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r190883938-2', from: 'n2014865958', to: 'n3374659530', points: [{ x: 150.6, y: 48.2 }, { x: 150.4, y: 37.5 }, { x: 168.1, y: 37.1 }, { x: 183.5, y: 36.3 }, { x: 220.8, y: 31.9 }, { x: 252.4, y: 29.2 }, { x: 262.3, y: 28.8 }, { x: 307.4, y: 33.5 }, { x: 329.6, y: 38.6 }, { x: 347.9, y: 43.4 }, { x: 350.7, y: 44.6 }, { x: 376.0, y: 55.1 }, { x: 403.5, y: 68.3 }, { x: 406.6, y: 69.8 }, { x: 488.7, y: 114.7 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r190883939-1', from: 'n2014865958', to: 'n2014865963', points: [{ x: 150.6, y: 48.2 }, { x: 151.2, y: 98.3 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r190883939-2', from: 'n2014865963', to: 'n2014865974', points: [{ x: 151.2, y: 98.3 }, { x: 152.2, y: 132.8 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r190883939-3', from: 'n2014865974', to: 'n295512658', points: [{ x: 152.2, y: 132.8 }, { x: 162.7, y: 126.5 }, { x: 174.1, y: 119.9 }, { x: 181.6, y: 117.6 }, { x: 214.5, y: 115.0 }, { x: 219.3, y: 115.1 }, { x: 223.5, y: 114.6 }, { x: 226.0, y: 113.7 }, { x: 227.3, y: 111.1 }, { x: 228.5, y: 104.4 }, { x: 261.4, y: 109.9 }, { x: 296.9, y: 119.2 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r190892859-1', from: 'n295512120', to: 'n2014914531', points: [{ x: 42.3, y: -128.0 }, { x: -68.5, y: -118.9 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r190892860-1', from: 'n2014914533', to: 'n3374658259', points: [{ x: 44.6, y: -104.1 }, { x: 119.7, y: -115.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r190892860-2', from: 'n3374658259', to: 'n2028415328', points: [{ x: 119.7, y: -115.2 }, { x: 123.9, y: -117.1 }, { x: 128.3, y: -123.0 }, { x: 129.9, y: -131.2 }, { x: 124.6, y: -176.5 }, { x: 123.7, y: -184.7 }, { x: 123.2, y: -191.5 }, { x: 120.2, y: -194.4 }, { x: 116.2, y: -195.4 }, { x: 78.6, y: -196.4 }, { x: 36.4, y: -196.6 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r192280050-1', from: 'n295512128', to: 'n3619691594', points: [{ x: 70.6, y: 168.3 }, { x: 59.2, y: 169.5 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r192280050-2', from: 'n3619691594', to: 'n2028390263', points: [{ x: 59.2, y: 169.5 }, { x: 51.6, y: 169.7 }, { x: 42.3, y: 168.0 }, { x: 28.8, y: 163.6 }, { x: 18.0, y: 160.4 }, { x: 10.9, y: 159.6 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r330498153-1', from: 'n3374658259', to: 'n3619720695', points: [{ x: 119.7, y: -115.2 }, { x: 123.3, y: -95.1 }, { x: 124.6, y: -91.5 }, { x: 127.2, y: -89.2 }, { x: 172.2, y: -87.2 }, { x: 175.4, y: -89.0 }, { x: 176.0, y: -93.1 }, { x: 177.9, y: -110.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r356571972-1', from: 'n3619690861', to: 'n3619720695', points: [{ x: 185.5, y: -94.2 }, { x: 183.7, y: -101.4 }, { x: 182.4, y: -104.4 }, { x: 180.3, y: -107.4 }, { x: 177.9, y: -110.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r356571972-2', from: 'n3619720695', to: 'n3619690866', points: [{ x: 177.9, y: -110.2 }, { x: 174.2, y: -116.5 }, { x: 171.0, y: -122.9 }, { x: 161.1, y: -145.3 }, { x: 160.1, y: -147.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r356571972-3', from: 'n3619690866', to: 'n3619690868', points: [{ x: 160.1, y: -147.2 }, { x: 158.6, y: -149.0 }, { x: 156.2, y: -149.3 }, { x: 151.2, y: -147.7 }, { x: 148.9, y: -148.0 }, { x: 147.4, y: -149.5 }, { x: 142.5, y: -168.4 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r356571975-1', from: 'n2028415335', to: 'n295484890', points: [{ x: -58.3, y: 100.0 }, { x: -59.0, y: -10.0 }, { x: -74.1, y: -18.6 }, { x: -85.2, y: -21.1 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r356571975-2', from: 'n295484890', to: 'n295484892', points: [{ x: -85.2, y: -21.1 }, { x: -95.3, y: -20.4 }, { x: -188.1, y: 12.4 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r356571978-1', from: 'n2014865974', to: 'n3619691602', points: [{ x: 152.2, y: 132.8 }, { x: 146.4, y: 136.8 }, { x: 137.0, y: 140.2 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r356571978-2', from: 'n3619691602', to: 'n3619691606', points: [{ x: 137.0, y: 140.2 }, { x: 109.1, y: 146.7 }, { x: 103.4, y: 148.3 }, { x: 101.4, y: 149.9 }, { x: 100.6, y: 152.2 }, { x: 100.4, y: 154.7 }, { x: 100.5, y: 158.1 }, { x: 102.7, y: 173.8 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r356571978-3', from: 'n3619691606', to: 'n3619691619', points: [{ x: 102.7, y: 173.8 }, { x: 127.4, y: 172.3 }, { x: 133.7, y: 173.2 }, { x: 137.5, y: 175.7 }, { x: 139.6, y: 178.4 }, { x: 141.0, y: 184.7 }, { x: 143.1, y: 200.5 }, { x: 144.6, y: 211.7 }, { x: 145.3, y: 224.5 }, { x: 147.0, y: 246.4 }, { x: 158.5, y: 246.8 }, { x: 209.2, y: 253.5 }, { x: 222.9, y: 256.1 }, { x: 238.3, y: 258.9 }, { x: 245.7, y: 261.5 }, { x: 254.0, y: 263.4 }, { x: 265.1, y: 265.2 }, { x: 286.1, y: 265.7 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r356575161-1', from: 'n3619690866', to: 'n3619705578', points: [{ x: 160.1, y: -147.2 }, { x: 173.7, y: -154.0 }, { x: 175.8, y: -154.4 }, { x: 178.0, y: -153.3 }, { x: 186.6, y: -145.6 }, { x: 188.6, y: -144.8 }, { x: 190.8, y: -145.4 }, { x: 196.4, y: -150.2 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r432302601-1', from: 'n3619691606', to: 'n4313816640', points: [{ x: 102.7, y: 173.8 }, { x: 71.6, y: 176.5 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r481542238-1', from: 'n4744520150', to: 'n2028415328', points: [{ x: 1.5, y: -242.4 }, { x: 5.2, y: -237.8 }, { x: 7.5, y: -235.8 }, { x: 11.6, y: -235.1 }, { x: 16.9, y: -236.5 }, { x: 21.2, y: -236.3 }, { x: 25.0, y: -233.7 }, { x: 28.2, y: -230.1 }, { x: 31.0, y: -226.3 }, { x: 34.2, y: -213.8 }, { x: 36.4, y: -196.6 }], lanes: 1, oneway: false, kind: 'residential', name: 'Tripura Bhairwi' },
      { id: 'r481542238-2', from: 'n2028415328', to: 'n295512120', points: [{ x: 36.4, y: -196.6 }, { x: 42.3, y: -128.0 }], lanes: 1, oneway: false, kind: 'residential', name: 'Tripura Bhairwi' },
      { id: 'r481542238-3', from: 'n295512120', to: 'n2014914533', points: [{ x: 42.3, y: -128.0 }, { x: 44.6, y: -104.1 }], lanes: 1, oneway: false, kind: 'residential', name: 'Tripura Bhairwi' },
      { id: 'r481542238-4', from: 'n2014914533', to: 'n11424996184', points: [{ x: 44.6, y: -104.1 }, { x: 48.0, y: -71.2 }, { x: 51.5, y: -37.4 }], lanes: 1, oneway: false, kind: 'residential', name: 'Tripura Bhairwi' },
      { id: 'r957467193-1', from: 'n2014914533', to: 'n8859595269', points: [{ x: 44.6, y: -104.1 }, { x: -7.6, y: -99.1 }], lanes: 1, oneway: false, kind: 'residential' },
      { id: 'r1057065844-1', from: 'n3619691602', to: 'n9712985684', points: [{ x: 137.0, y: 140.2 }, { x: 138.7, y: 171.6 }], lanes: 1, oneway: false, kind: 'service' },
      { id: 'r1231838839-1', from: 'n2014865960', to: 'n1702225601', points: [{ x: 58.6, y: 53.0 }, { x: 61.3, y: 77.3 }, { x: 65.5, y: 107.9 }], lanes: 1, oneway: false, kind: 'service', name: 'Tripura Bhairwi' },
      { id: 'r1231838839-2', from: 'n1702225601', to: 'n295512128', points: [{ x: 65.5, y: 107.9 }, { x: 70.6, y: 168.3 }], lanes: 1, oneway: false, kind: 'service', name: 'Tripura Bhairwi' },
      { id: 'r1231838839-3', from: 'n295512128', to: 'n4313816640', points: [{ x: 70.6, y: 168.3 }, { x: 71.6, y: 176.5 }], lanes: 1, oneway: false, kind: 'service', name: 'Tripura Bhairwi' },
      { id: 'r1231838839-4', from: 'n4313816640', to: 'n295512222', points: [{ x: 71.6, y: 176.5 }, { x: 77.7, y: 209.4 }, { x: 79.1, y: 269.1 }], lanes: 1, oneway: false, kind: 'service', name: 'Tripura Bhairwi' },
      { id: 'r1231838842-1', from: 'n3619691594', to: 'n11424996214', points: [{ x: 59.2, y: 169.5 }, { x: 54.8, y: 158.8 }, { x: 50.4, y: 151.1 }, { x: 42.0, y: 139.7 }, { x: 32.7, y: 129.7 }, { x: 19.6, y: 119.3 }, { x: 9.4, y: 110.5 }, { x: 2.6, y: 102.7 }, { x: -4.6, y: 92.8 }], lanes: 1, oneway: false, kind: 'service' },
    ],
  },
}

/** The busiest day on record in the daily counts we found: 6,55,878 devotees on 27 Jan 2025 (Patrika).
 * Over about 20 open hours that is about 547 a minute on average. The model's slice is the busiest
 * 10 minutes, ASSUMED to run at 1.5 times the day's average: 820 a minute, 8,200 people. These are
 * estimates, not counts. Not a claim about what happened at the temple that day. */
export const kashiRecordDay: Scenario = {
  name: 'Record day (27 Jan 2025): busiest 10 minutes',
  mode: 'normal',
  walkers: 8200,
  cars: 0,
  twoWheelers: 0,
  peoplePerCar: 3,
  arrivalStartMin: 0,
  arrivalEndMin: 10,
  durationMin: 40,
  seed: 42,
}

/** An ordinary day (A34). The temple's chief executive put usual days above 1.5 lakh devotees (IANS, 2 April 2024).
 * Same arithmetic as the record day: 1,50,000 over 20 hours, times the 1.5 peak factor (our guess), for 10 minutes
 * = 1,875, rounded to 1,900. */
export const kashiOrdinaryDay: Scenario = {
  ...kashiRecordDay,
  name: 'Ordinary day: busiest 10 minutes',
  walkers: 1900,
}
