import { describe, expect, it } from 'vitest'
import { route } from '../app/flow'
import json from '../../public/validation.json'
import { scale, validationCharts, type ValidationData } from './chart'

const data = json as ValidationData

describe('/validation charts', () => {
  it('is its own page', () => {
    expect(route('/validation', '')).toBe('validation')
  })

  it('maps a value range onto pixels, y upwards', () => {
    const x = scale([0, 10], [40, 440])
    expect(x(0)).toBe(40)
    expect(x(5)).toBe(240)
    const y = scale([0, 2], [260, 20])
    expect(y(2)).toBe(20)
  })

  it('draws both tests from the committed JSON', () => {
    const [speed, gates] = validationCharts(data)
    expect(speed.series.map((s) => s.name)).toEqual(['MelaSafe', 'Weidmann'])
    expect(speed.series[0].points).toHaveLength(data.speedDensity.results.length)
    expect(speed.series[0].points[0]).toEqual({ x: 0.5, y: 1.212 })
    expect(gates.series.map((s) => s.name)).toEqual(['MelaSafe', 'Seyfried et al.', 'Kretz et al.'])
    expect(gates.line).toEqual({ y: 1.367, name: 'Green Guide design flow' })
    // Every point sits inside the axes.
    for (const c of [speed, gates]) {
      for (const s of c.series) for (const p of s.points) {
        expect(p.x).toBeGreaterThanOrEqual(c.x.min)
        expect(p.x).toBeLessThanOrEqual(c.x.max)
        expect(p.y).toBeLessThanOrEqual(c.y.max)
      }
    }
  })
})
