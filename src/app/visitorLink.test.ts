import { describe, expect, it } from 'vitest'
import { newYearEvening, shantiVihar } from '../shared/society'
import { toLatLng } from '../shared/geo'
import { planFrom } from './planFrom'
import { encodePlan, packJson, planPayload } from './planLink'
import { decodeVisitor, encodeVisitor, visitorCode, visitorLatLng, visitorLink, type VisitorPayload } from './visitorLink'
import { simplifyOutline, visitorPayload } from './visitorPayload'
import { simulate } from '../sim'
import { APP_SIM_OPTIONS } from './useSimulation'

const result = simulate(shantiVihar, newYearEvening, APP_SIM_OPTIONS)
const plan = planFrom(shantiVihar, newYearEvening, result, { safeLimit: null })
const extras = { date: '2026-12-31', helpline: ' 98000 00000 ', wear: 'orange caps' }
const payload = async (): Promise<VisitorPayload> => (await visitorPayload(shantiVihar, newYearEvening, result, plan, extras))!

describe('visitor link (A43)', () => {
  it('comes back as it went in', async () => {
    const p = await payload()
    const link = await visitorLink('https://melasafe.example', p)
    expect(link).toMatch(/^https:\/\/melasafe\.example\/go#v=[A-Za-z0-9_-]+$/)
    expect(await decodeVisitor(visitorCode(new URL(link).hash)!)).toEqual(p)
  })

  it('carries what a visitor needs and nothing of the plan', async () => {
    const p = await payload()
    expect(p).toMatchObject({ event: newYearEvening.name, place: shantiVihar.name, date: '2026-12-31', start: '19:00', helpline: '98000 00000', wear: 'orange caps' })
    expect(p.waysIn.map((w) => w.name)).toEqual(['Main gate', 'Side gate (on foot)'])
    expect(p.parking.map((l) => [l.name, l.capacity])).toEqual([['Parking A', 30], ['Parking B', 40]])
    expect(Object.keys(p).filter((k) => /wall|road|fix|layout|scenario|barric|sign/i.test(k))).toEqual([])
    expect(JSON.stringify(p)).not.toContain('Tower A"') // the buildings stay out
  })

  it('takes the meeting point the organiser picks, if that post is in the plan', async () => {
    const meetAt = async (id: string) => (await visitorPayload(shantiVihar, newYearEvening, result, plan, { meetAt: id }))!.meetAt
    expect(await meetAt('V3')).toBe('V3')
    expect(await meetAt('V99')).toBe((await payload()).meetAt)
  })

  it('gives no visitor link for a run that says nothing to a visitor', async () => {
    const of = (change: object, scenario = newYearEvening) => visitorPayload(shantiVihar, scenario, { ...result, ...change }, plan)
    expect(await of({ frames: [] })).toBeNull() // a demo's saved result
    expect(await of({ warnings: ['900 people had no way through. Check that walls and gates leave a path in and out.'] })).toBeNull()
    expect(await of({}, { ...newYearEvening, mode: 'exit-all' })).toBeNull()
  })

  it('reads a broken link, a plan link or a changed payload as no link', async () => {
    const p = await payload()
    const code = await encodeVisitor(p)
    expect(await decodeVisitor(code.slice(0, 200))).toBeNull()
    expect(await decodeVisitor('not-a-link')).toBeNull()
    expect(await decodeVisitor(await encodePlan(planPayload(shantiVihar, newYearEvening, 'tiles')))).toBeNull()
    for (const bad of [{ v: 2 }, { waysIn: [{ name: 'x' }] }, { levels: [7] }, { spot: [[{ x: 'a', y: 1 }]] }, { start: 'soon' }, { origin: null }, { posts: undefined }])
      expect(await decodeVisitor(await packJson({ ...p, ...bad }))).toBeNull()
    expect(visitorCode('#p=abc')).toBeNull()
    expect(visitorCode('')).toBeNull()
  })

  it('gives the place on the earth of any point, for Directions', async () => {
    const p = await payload()
    const at = visitorLatLng(p, p.parking[0].at)
    const real = toLatLng({ x: 70, y: -81 }, shantiVihar.origin)
    expect(Math.abs(at.lat - real.lat)).toBeLessThan(0.00001)
    expect(Math.abs(at.lng - real.lng)).toBeLessThan(0.00001)
  })

  it('makes an outline coarser without losing its shape', () => {
    const square = [{ x: 0, y: 0 }, { x: 5, y: 0.4 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 5, y: 10.3 }, { x: 0, y: 10 }]
    expect(simplifyOutline(square, 1)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])
    expect(simplifyOutline(square, 100).length).toBeGreaterThanOrEqual(3)
  })
})
