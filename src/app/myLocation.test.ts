import { describe, expect, it } from 'vitest'
import { areaName, areaUrl, locationProblem } from './myLocation'

describe('use my location', () => {
  it('asks for the area with the position rounded to about 100 m', () => {
    const q = new URL(areaUrl(26.487234, 74.550987)).searchParams
    expect([q.get('lat'), q.get('lon'), q.get('zoom')]).toEqual(['26.487', '74.551', '14'])
  })

  it('names the plan after the area, or plainly when there is no name', () => {
    expect(areaName({ display_name: 'Pushkar, Ajmer, Rajasthan, India' })).toBe('Pushkar, Ajmer, Rajasthan, India')
    for (const none of [null, {}, { error: 'Unable to geocode' }, { display_name: ' ' }]) expect(areaName(none)).toBe('Your place')
  })

  it('says what to do when the phone refuses or cannot tell', () => {
    expect(locationProblem(1)).toContain('Allow it')
    for (const code of [0, 2, 3]) expect(locationProblem(code)).toContain('search by name')
  })
})
