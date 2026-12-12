import { describe, expect, it } from 'vitest'
import { SHOWN_DEMOS } from '../demos/demos'
import { pushkarTemple } from '../shared/examples'
import { isExample, missingToRun, placeAt } from './newPlace'

const shivajiPark = { name: 'Shivaji Park, Dadar West, Mumbai', lat: 19.0269, lng: 72.838 }

describe('placeAt', () => {
  it('starts an empty drawing at a different place, named after it', () => {
    const next = placeAt(pushkarTemple, shivajiPark)
    expect(next.elements).toEqual([])
    expect(next.roads.segments).toEqual([])
    expect(next.name).toBe('Shivaji Park')
    expect(next.origin).toEqual({ lat: 19.0269, lng: 72.838 })
  })

  it('keeps the drawing when the pick is the same place', () => {
    const next = placeAt(pushkarTemple, { name: 'Brahma Temple', lat: pushkarTemple.origin.lat + 0.0005, lng: pushkarTemple.origin.lng })
    expect(next.elements).toBe(pushkarTemple.elements)
    expect(next.name).toBe(pushkarTemple.name)
  })
})

describe('isExample', () => {
  it('knows the shipped example from a changed one', () => {
    expect(isExample(pushkarTemple)).toBe(true)
    expect(isExample({ ...pushkarTemple, elements: pushkarTemple.elements.slice(1) })).toBe(false)
  })
})

describe('missingToRun', () => {
  const scenario = SHOWN_DEMOS[0].scenario

  it('asks for a destination and a starting point on an empty place', () => {
    const empty = placeAt(pushkarTemple, shivajiPark)
    expect(missingToRun(empty, { ...scenario, mode: 'normal', walkers: 100 })).toEqual(['Where people go', 'Where people come from'])
    expect(missingToRun(empty, { ...scenario, mode: 'exit-all' })).toEqual(['Where people go'])
  })

  it('lets every demo run', async () => {
    for (const d of SHOWN_DEMOS) expect(missingToRun(await d.load(), d.scenario), d.id).toEqual([])
  })
})
