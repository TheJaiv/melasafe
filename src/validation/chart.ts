// /validation (B19): the shape of public/validation.json (A24) and the two charts drawn from it. Pure, tested.

export interface ValidationData {
  generatedAt: string
  model: { freeSpeedMs: number; speedZeroAtPerM2: number; gateFlowPerMetrePerMin: number; cellSizeM: number; stepSec: number }
  bottleneck: {
    setup: string
    results: { widthM: number; specificFlow: number; jammed: boolean }[]
    references: { name: string; citation: string; url: string; where: string; points?: { widthM: number; specificFlow: number }[]; specificFlow?: number }[]
  }
  speedDensity: {
    setup: string
    results: { density: number; speed: number; weidmann: number }[]
    reference: { name: string; citation: string; url: string; formula: string }
  }
  summary: string[]
}

export type Pt = { x: number; y: number }
export interface Series {
  name: string
  points: Pt[]
  /** Ours is solid black; the published ones are grey, each with its own marker. */
  style: 'ours' | 'ref-circle' | 'ref-square'
  joined: boolean
}
export interface Chart {
  title: string
  x: { label: string; min: number; max: number; ticks: number[] }
  y: { label: string; min: number; max: number; ticks: number[] }
  series: Series[]
  line?: { y: number; name: string }
}

/** Linear map from a value range to a pixel range. */
export function scale([d0, d1]: [number, number], [r0, r1]: [number, number]): (v: number) => number {
  return (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0)
}

const ticks = (min: number, max: number, step: number) => {
  const out: number[] = []
  for (let v = min; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

export function validationCharts(d: ValidationData): [Chart, Chart] {
  const speed: Chart = {
    title: 'Walking speed in a crowd',
    x: { label: 'People per m²', min: 0, max: 6, ticks: ticks(0, 6, 1) },
    y: { label: 'Speed, m/s', min: 0, max: 1.4, ticks: ticks(0, 1.4, 0.2) },
    series: [
      { name: 'MelaSafe', style: 'ours', joined: true, points: d.speedDensity.results.map((r) => ({ x: r.density, y: r.speed })) },
      { name: 'Weidmann', style: 'ref-circle', joined: true, points: d.speedDensity.results.map((r) => ({ x: r.density, y: r.weidmann })) },
    ],
  }
  const refs = d.bottleneck.references.filter((r) => r.points)
  const guide = d.bottleneck.references.find((r) => r.specificFlow !== undefined)
  const gates: Chart = {
    title: 'Flow through a gate',
    x: { label: 'Gate width, m', min: 0.5, max: 2.75, ticks: ticks(0.5, 2.5, 0.5) },
    y: { label: 'People per metre per second', min: 0, max: 2.2, ticks: ticks(0, 2.2, 0.5) },
    series: [
      { name: 'MelaSafe', style: 'ours', joined: true, points: d.bottleneck.results.map((r) => ({ x: r.widthM, y: r.specificFlow })) },
      ...refs.map((r, i) => ({
        name: r.name.replace(/, bottleneck experiments$/, ''),
        style: (i === 0 ? 'ref-circle' : 'ref-square') as Series['style'],
        joined: false,
        points: r.points!.map((p) => ({ x: p.widthM, y: p.specificFlow })),
      })),
    ],
    line: guide ? { y: guide.specificFlow!, name: 'Green Guide design flow' } : undefined,
  }
  return [speed, gates]
}
