import { describe, expect, it } from 'vitest'
import { kashiRecordDay, kashiVishwanathDham } from '../demos/kashiVishwanath'
import { DEMOS } from '../demos/demos'
import type { EventPlan, Metrics } from '../shared/types'
import { flaggedGate, forExitRun, guestGates } from './firstScreens'
import { guestMessage } from './printText'
import { eventPlanTexts } from './plan'

const plan: EventPlan = {
  verdict: 'unsafe',
  expectedPeople: 2500,
  safeLimit: 1000,
  parking: [],
  overflowCars: 0,
  signs: [
    { id: 'S1', p: { x: 0, y: 0 }, kind: 'entry', label: 'Entry', arrow: 'straight', audience: 'walk' },
    { id: 'S2', p: { x: 5, y: 0 }, kind: 'parking', label: 'Parking A', arrow: 'left', audience: 'drive' },
  ],
  barricades: [],
  posts: [
    { id: 'V1', p: { x: 0, y: 0 }, people: 4, duty: 'Keep the gate clear; stop entry if people stand still inside (about 90 people a minute at the peak)' },
    { id: 'V2', p: { x: 9, y: 9 }, people: 2, duty: 'Keep people moving; if it gets packed, tell the gate to pause entry' },
  ],
  timeline: [{ atMin: 3, untilMin: 9, text: 'Crush risk near the stairs: pause entry and let people in in batches' }],
} as unknown as EventPlan

// The north-west gate's middle is at about (-9.9, 92.9).
const crushAtNorthWest = { peakDensity: 7, peakDensityAt: { x: -9, y: 90 } } as Metrics

describe('B23 first screens', () => {
  it('an everyone-leaves plan has no banners for people walking in and no stop-entry duty', () => {
    const out = forExitRun(plan)
    expect(out.signs.map((s) => s.id)).toEqual(['S2'])
    expect(out.posts.map((p) => p.duty).join(' ')).not.toMatch(/entry/i)
    expect(out.timeline[0].text).toBe('Crush risk near the stairs: hold people back and let them out in batches')
    expect(out.posts[0].duty).toContain('(about 90 people a minute at the peak)')
  })

  it('guests are never sent to the gate the run flags for crush risk', () => {
    expect(flaggedGate(kashiVishwanathDham, crushAtNorthWest)?.id).toBe('gate-north-west')
    expect(guestGates(kashiVishwanathDham, crushAtNorthWest)[0].id).toBe('gate-ganga')
    const msg = guestMessage(plan, kashiVishwanathDham, kashiRecordDay, null, '', crushAtNorthWest)
    expect(msg).toContain('Ganga Dwar')
    expect(msg).not.toContain('North-west')
    const texts = eventPlanTexts(
      { layout: kashiVishwanathDham, scenario: kashiRecordDay, before: crushAtNorthWest, language: 'en', eventPlan: plan },
      'en',
    )
    expect(texts.guestMessage).toContain('Ganga Dwar')
    expect(texts.guestMessage).not.toContain('North-west')
  })

  it('no gate is flagged when nothing reached crush risk', () => {
    expect(flaggedGate(kashiVishwanathDham, { ...crushAtNorthWest, peakDensity: 3 })).toBeUndefined()
  })

  it('an everyone-leaves run writes no guest message', () => {
    const exit = DEMOS.find((d) => d.id === 'backtest-elphinstone')!
    const texts = eventPlanTexts({ layout: kashiVishwanathDham, scenario: exit.scenario, before: crushAtNorthWest, language: 'en', eventPlan: plan }, 'en')
    expect(exit.scenario.mode).toBe('exit-all')
    expect(texts.guestMessage).toBeUndefined()
  })

  it('only Shanti Vihar says made-up; back-tests say rebuilt from public reports', () => {
    for (const d of DEMOS.filter((x) => x.kind !== 'real')) {
      expect(d.planNote).toBeTruthy()
      if (d.id.startsWith('backtest')) expect(d.planNote).toContain('Rebuilt from public reports')
      if (d.planNote?.includes('made-up')) expect(d.id).toBe('society')
    }
  })
})
