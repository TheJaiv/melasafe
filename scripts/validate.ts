// Validation against published experiments (task A24). Writes public/validation.json.
// Run: npx tsx scripts/validate.ts
//
// Reference values are copied from the sources named next to them. None is invented; where a
// paper gives a value only in a figure, it is left out.

import { writeFileSync } from 'node:fs'
import { BOTTLENECK_WIDTHS_M, CORRIDOR_DENSITIES, bottleneckFlow, corridorSpeed, weidmannSpeed } from '../src/sim/validate.ts'

const GREEN_GUIDE_PER_M_PER_S = 82 / 60

const references = {
  seyfried: {
    name: 'Seyfried et al., bottleneck experiments',
    citation:
      'A. Seyfried, O. Passon, B. Steffen, M. Boltes, T. Rupprecht, W. Klingsch, "New insights into pedestrian flow through bottlenecks", arXiv:physics/0702004 (v2, 2007); published in Transportation Science 43(3), 2009.',
    url: 'https://arxiv.org/abs/physics/0702004',
    where: 'Table 2, specific flow Js = ΔN/(Δt·b) for the runs with ΔN = 60 (the largest groups).',
    // width (m) -> specific flow, people per metre per second
    points: [
      { widthM: 0.8, specificFlow: 1.61 },
      { widthM: 0.9, specificFlow: 1.86 },
      { widthM: 1.0, specificFlow: 1.9 },
      { widthM: 1.1, specificFlow: 1.93 },
      { widthM: 1.2, specificFlow: 1.97 },
    ],
  },
  kretz: {
    name: 'Kretz et al., bottleneck experiments',
    citation:
      'T. Kretz, A. Grünebohm, M. Schreckenberg, "Experimental study of pedestrian flow through a bottleneck", J. Stat. Mech. (2006) P10014, arXiv:physics/0610077.',
    url: 'https://arxiv.org/abs/physics/0610077',
    where: 'Table 3, average time gap between people passing: 0.70 s at 0.8 m, 0.56 s at 1.0 m, 0.47 s at 1.2 m. Flow = 1 / time gap; specific flow = flow / width.',
    points: [
      { widthM: 0.8, timeGapSec: 0.7 },
      { widthM: 1.0, timeGapSec: 0.56 },
      { widthM: 1.2, timeGapSec: 0.47 },
    ].map((p) => ({ widthM: p.widthM, specificFlow: round(1 / p.timeGapSec / p.widthM, 3), timeGapSec: p.timeGapSec })),
  },
  greenGuide: {
    name: 'Green Guide design flow (UK Guide to Safety at Sports Grounds)',
    citation:
      'Sports Grounds Safety Authority, Guide to Safety at Sports Grounds ("Green Guide"), 6th edition, 2018: maximum flow 82 people per metre width per minute on a level surface (66 on a stepped surface), as quoted on the SGSA egress page.',
    url: 'https://sgsa.org.uk/physical-factors/circulation/egress/',
    where: '82 per metre per minute = 1.367 people per metre per second. A design figure for planning, not a measurement.',
    specificFlow: round(GREEN_GUIDE_PER_M_PER_S, 3),
  },
  weidmann: {
    name: 'Weidmann fundamental diagram',
    citation:
      'U. Weidmann, Transporttechnik der Fussgänger, Schriftenreihe des IVT Nr. 90, ETH Zürich, 1993 (2nd edition). Free speed 1.34 m/s and maximum density 5.4 per m² as quoted in A. Seyfried, B. Steffen, W. Klingsch, M. Boltes, "The fundamental diagram of pedestrian movement revisited", J. Stat. Mech. (2005) P10002 (arXiv:physics/0506170); the form v = v0 (1 - exp(-1.913 (1/ρ - 1/5.4))) with γ = 1.913 per m² as written in the EPFL TRANSP-OR technical report linked below.',
    url: 'https://arxiv.org/abs/physics/0506170',
    urlFormula: 'https://transp-or.epfl.ch/documents/technicalReports/NikBieFar_PedMixFD_2015.pdf',
    formula: 'v(ρ) = 1.34 · (1 − exp(−1.913 · (1/ρ − 1/5.4))) m/s',
  },
}

function round(v: number, digits: number): number {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

const pct = (ours: number, ref: number) => round(((ours - ref) / ref) * 100, 0)

// ---------------------------------------------------------------- bottleneck

const ours = BOTTLENECK_WIDTHS_M.map((w) => bottleneckFlow(w))
const bottleneck = ours.map((o) => {
  const lab = [references.seyfried.points, references.kretz.points]
    .map((pts) => pts.find((p) => Math.abs(p.widthM - o.widthM) < 1e-9)?.specificFlow)
    .filter((v): v is number => v !== undefined)
  const labMean = lab.length ? round(lab.reduce((a, b) => a + b, 0) / lab.length, 3) : null
  const jammed = !Number.isFinite(o.specificFlow)
  return {
    widthM: o.widthM,
    people: o.people,
    jammed,
    flowPerSec: jammed ? null : o.flowPerSec,
    specificFlow: jammed ? null : o.specificFlow,
    labSpecificFlow: labMean,
    vsLabPercent: jammed || labMean === null ? null : pct(o.specificFlow, labMean),
    vsGreenGuidePercent: jammed ? null : pct(o.specificFlow, references.greenGuide.specificFlow),
  }
})

// ---------------------------------------------------------------- speed and density

const speed = CORRIDOR_DENSITIES.map((d) => {
  const o = corridorSpeed(d)
  const ref = round(weidmannSpeed(d), 3)
  return { density: d, speed: o.speed, weidmann: ref, differenceMs: round(o.speed - ref, 3), vsWeidmannPercent: ref > 0.05 ? pct(o.speed, ref) : null }
})

const working = bottleneck.filter((b) => !b.jammed)
const summary = [
  `Walking speed: free walking matches Weidmann (1.34 m/s). In a crowd our walkers are faster than Weidmann's curve: ${speed
    .filter((s) => [1, 2, 3, 5].includes(s.density))
    .map((s) => `${s.speed} vs ${s.weidmann} m/s at ${s.density}/m²`)
    .join(', ')}. The model's speed reaches zero at 8 people/m² instead of 5.4, so it lets dense crowds move too fast and may understate how long a packed area stays packed.`,
  `Bottlenecks: through ${working.map((b) => `${b.widthM} m`).join(', ')} openings our steady flow is ${working
    .map((b) => b.specificFlow)
    .join(', ')} people per metre per second, below the Green Guide design figure (1.37) and the lab experiments (1.6 to 2.0 for 0.8 to 1.2 m). So the model is cautious about gates: it lets fewer people through than measured, which overstates queues at gates. The flow also stops growing above 1.6 m (${working
    .filter((b) => b.widthM >= 1.6)
    .map((b) => `${b.flowPerSec} people/s at ${b.widthM} m`)
    .join(', ')}), while experiments show it growing in proportion to the width, so widening an already wide gate gains less in the model than it would on the ground.`,
  ...(bottleneck.some((b) => b.jammed)
    ? [
        `Openings one grid cell wide (${bottleneck
          .filter((b) => b.jammed)
          .map((b) => `${b.widthM} m`)
          .join(' and ')}) jam for good after the first few people. This is an engine bug.`,
      ]
    : []),
  `Flow comes in steps of about one person per second per 1 m grid cell of opening (${working.map((b) => `${b.flowPerSec}/s at ${b.widthM} m`).join(', ')}), so it does not grow smoothly with width as in the experiments.`,
]

const out = {
  generatedAt: new Date().toISOString(),
  task: 'A24',
  model: { freeSpeedMs: 1.34, speedZeroAtPerM2: 8, gateFlowPerMetrePerMin: 82, cellSizeM: 1, stepSec: 0.5 },
  bottleneck: {
    setup:
      'A 10 x 10 m room, one exit in the middle of a wall, 200 people (fewer if the room holds fewer at the start density). Everyone leaves at once; the steady flow is measured from 20% to 80% of people out.',
    results: bottleneck,
    references: [references.seyfried, references.kretz, references.greenGuide],
  },
  speedDensity: {
    setup:
      'A corridor 4 m wide and 120 m long. People stand at a set density between 20 and 60 m and all walk the same way; those starting between 30 and 50 m are timed for 10 s.',
    results: speed,
    reference: references.weidmann,
  },
  summary,
}

writeFileSync('public/validation.json', JSON.stringify(out, null, 2) + '\n')
console.log(summary.join('\n'))
