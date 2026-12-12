import { describe, expect, it } from 'vitest'
import { chinnaswamyBacktest as cb } from './backtestChinnaswamy'

// The numbers on /validation must be the ones the committed runs gave (scripts/backtest-chinnaswamy/results).
type Road = { minutesBlocked: number; longestBlockedM: number; metres: number }
type Run = { full: { at: string; outside: number } | null; minutesAtCrushAnywhere: number; gates: { id: string; minutesAtCrush: number }[]; roads: [Road, Road] }
const file = { slowChecks: 'slow-checks', threeOpen: 'three-open', allOpen: 'all-open' }
const files = import.meta.glob<Run>('../../scripts/backtest-chinnaswamy/results/*-20??.json', { eager: true, import: 'default' })
const runs = (setup: keyof typeof file, people: number): Run[] =>
  [2025, 2026, 2027].map((seed) => files[`../../scripts/backtest-chinnaswamy/results/${file[setup]}-${people}-${seed}.json`])
const span = (v: number[]) => [Math.min(...v), Math.max(...v)]

describe('Chinnaswamy numbers come from the committed runs (C18)', () => {
  it('40,000 people: gates and roads, all three setups', () => {
    for (const setup of ['slowChecks', 'allOpen', 'threeOpen'] as const) {
      const all = runs(setup, cb.crowd)
      const s = cb.setups[setup]
      for (const g of s.gates) expect(span(all.map((r) => r.gates.find((x) => x.id === g.gate)!.minutesAtCrush)), `${setup} ${g.gate}`).toEqual(g.minutes)
      expect(span(all.map((r) => r.roads[0].minutesBlocked))).toEqual(s.blockedMin.queens)
      expect(span(all.map((r) => r.roads[1].minutesBlocked))).toEqual(s.blockedMin.link)
    }
  })

  it('2 and 3 lakh people', () => {
    expect(cb.reportedCrowd).toHaveLength(4)
    for (const c of cb.reportedCrowd) {
      const all = runs(c.setup, c.people)
      expect(all.map((r) => r.full!.at).sort()[0]).toBe(c.fullAt)
      expect(all.map((r) => r.full!.outside)).toEqual([c.outside, c.outside, c.outside])
      expect(Math.min(...all.map((r) => r.gates.filter((g) => g.minutesAtCrush >= 1).length))).toBe(c.gatesAtCrush)
      ;([['queens', 0], ['link', 1]] as const).forEach(([road, i]) => {
        expect(span(all.map((r) => r.roads[i].minutesBlocked))).toEqual(c[road].blockedMin)
        expect(Math.max(...all.map((r) => r.roads[i].longestBlockedM))).toBe(c[road].longestM)
        expect(all[0].roads[i].metres).toBe(cb.roadM[road])
      })
    }
  })
})
