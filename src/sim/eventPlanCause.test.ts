import { describe, expect, it } from 'vitest'
import { elphinstoneBridge, elphinstoneMorning } from '../shared/backtest'
import { newYearEvening, shantiVihar } from '../shared/society'
import { DEFAULT_SIM_OPTIONS } from '../shared/types'
import { runSimulation } from './engine'
import { buildEventPlan, parkingCause } from './eventPlan'

// A33: the main cause says what is really short, and everyone-leaves runs never say "arriving".
const opts = { ...DEFAULT_SIM_OPTIONS, frameEverySec: 10 }

describe('what sets the limit (A33)', () => {
  it('Shanti Vihar: the crowd is fine and cars overflow, so the main cause is the parking', () => {
    const plan = buildEventPlan(shantiVihar, newYearEvening, runSimulation(shantiVihar, newYearEvening, opts))
    expect(plan.overflowCars).toBeGreaterThan(0)
    expect(plan.limitBecause).toBe(`Parking: 2 lots hold 70 cars, ${70 + plan.overflowCars} come, ${plan.overflowCars} find no space`)
    expect(plan.crowdNote).toMatch(/^Nothing is short here/)
  }, 60000)

  it('Elphinstone: an everyone-leaves run never says "arriving", and the crowd stays the cause', () => {
    const plan = buildEventPlan(elphinstoneBridge, elphinstoneMorning, runSimulation(elphinstoneBridge, elphinstoneMorning, opts))
    expect(JSON.stringify(plan)).not.toMatch(/arriv/i)
    expect(plan.limitBecause).toMatch(/leaving at the peak/)
    expect(plan.crowdNote).toBeUndefined()
  }, 60000)

  it('the parking line for one lot and for none', () => {
    const lot = { lotId: 'p', label: 'Parking A', capacity: 30, carsParked: 30, fillOrder: 1 }
    expect(parkingCause([lot], 5)).toBe('Parking: 1 lot holds 30 cars, 35 come, 5 find no space')
    expect(parkingCause([], 12)).toBe('Parking: none is marked, and 12 cars find no space')
  })
})
