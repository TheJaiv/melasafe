import { describe, expect, it } from 'vitest'
import { nearestLabel } from '../app/eventPlanView'
import { BUILDING_PREFIX } from '../app/tileBuildings'
import { nameNear } from '../sim/eventPlan'
import { bakedBuildings, demoLayout } from './demoBuildings'
import { kashiVishwanathDham } from './kashiVishwanath'
import pushkar from './pushkar.buildings.json'

describe('baked buildings on the demos (B36)', () => {
  it('finds the baked buildings by the venue origin, and none for other places', () => {
    expect(bakedBuildings(kashiVishwanathDham.origin)?.length).toBeGreaterThan(0)
    expect(bakedBuildings(pushkar.origin)?.length).toBeGreaterThan(100)
    expect(bakedBuildings({ lat: 12.97, lng: 77.59 })).toBeNull()
  })

  it('adds the buildings to the demo layout and keeps every drawn element', () => {
    const layout = demoLayout(kashiVishwanathDham)
    const added = layout.elements.filter((e) => e.id.startsWith(BUILDING_PREFIX))
    expect(added.length).toBeGreaterThan(0)
    for (const e of kashiVishwanathDham.elements) expect(layout.elements.some((x) => x.id === e.id)).toBe(true)
  })

  it('never names a spot after a map building', () => {
    const layout = demoLayout(kashiVishwanathDham)
    const building = layout.elements.find((e) => e.id.startsWith(BUILDING_PREFIX))!
    const onIt = building.points[0]
    expect(nearestLabel(layout, onIt)).not.toBe(building.label)
    expect(nameNear(layout, onIt)).not.toBe(building.label)
  })
})
