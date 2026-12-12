import { describe, expect, it } from 'vitest'
import { DEMOS } from '../demos/demos'
import { chanceOfHits, chinnaswamyLines, reportedVsModel } from './reportedVsModel'

describe('Reported vs model (C16)', () => {
  it('every back-test demo has a box, and no other demo does', () => {
    for (const d of DEMOS) expect(!!reportedVsModel(d.id), d.id).toBe(!!d.backtest)
    expect(DEMOS.filter((d) => d.backtest).length).toBe(4)
  })

  it('Chinnaswamy: the gates reported, the gates flagged, the miss and the chance', () => {
    const c = chinnaswamyLines()
    expect(c.reported).toBe('Reported: 11 people died, at Gates 1, 6, 7 and 17 to 21, between 15:30 and 17:30.')
    expect(c.model).toBe('Model: it flags Gates 1, 2, 6, 7, 17 and 21, which reports name, and misses Gate 18; it also flags Gates 3, 4, 5, 8, 9, 19 and 20.')
    expect(c.trust).toContain('It flags 13 of the 14 gates, so the match says little')
    expect(c.trust).toContain('about 100% of the time')
  })

  it('the chance of hits by luck is the hypergeometric tail', () => {
    // 14 gates, 7 named, 8 flagged: 5 or more hits in 889 of the 3,003 ways to pick 8.
    expect(chanceOfHits(14, 7, 8, 5)).toBeCloseTo(889 / 3003, 6)
    expect(chanceOfHits(14, 7, 8, 0)).toBeCloseTo(1, 9)
  })

  it('Elphinstone: the reported place and the model runs', () => {
    const e = reportedVsModel('backtest-elphinstone')!
    expect(e.reported).toContain('22 or 23 people died')
    expect(e.model).toBe('Model: crush risk on the exit stairs in 8 of 8 runs, for 10.1 to 15.1 minutes.')
    expect(reportedVsModel('backtest-elphinstone-held')!.model).toContain('in 0 of 8 runs')
  })
})
