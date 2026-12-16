import { describe, expect, it } from 'vitest'
import { pushkarTemple, kartikPurnimaMorning } from '../shared/examples'
import { newYearEvening, shantiVihar } from '../shared/society'
import { codeFromHash, dayLink, decodePlan, encodePlan, opensDay, parsePlanFile, planLink, planPayload, QR_MAX_CHARS } from './planLink'
import { qrPath } from './planQr'

describe('plan link (B24)', () => {
  it('round-trips Pushkar and Shanti Vihar: same layout (to 10 cm) and the same scenario', async () => {
    for (const [layout, scenario, demo] of [
      [pushkarTemple, kartikPurnimaMorning, 'pushkar'],
      [shantiVihar, newYearEvening, 'society'],
    ] as const) {
      const payload = planPayload(layout, scenario, { demo }, { date: '2026-12-31', planView: demo === 'society' })
      const link = await planLink('https://melasafe.example', payload)
      const code = codeFromHash(link.slice(link.indexOf('#')))
      expect(code).toBeTruthy()
      const back = await decodePlan(code!)
      expect(back).toEqual(payload)
      expect(back!.scenario).toEqual(scenario)
      expect(back!.layout.elements.map((e) => e.id)).toEqual(layout.elements.map((e) => e.id))
      back!.layout.elements.forEach((e, i) =>
        e.points.forEach((p, j) => expect(Math.abs(p.x - layout.elements[i].points[j].x)).toBeLessThanOrEqual(0.05)),
      )
      expect('roads' in back!.layout).toBe(false)
      // Short enough for a QR code on the annexure.
      expect(link.length).toBeLessThanOrEqual(QR_MAX_CHARS)
      expect(qrPath(link)).not.toBeNull()
    }
  })

  it('rejects anything that is not a plan', async () => {
    expect(await decodePlan('not-a-plan')).toBeNull()
    expect(await decodePlan(await encodePlan({ v: 2 } as never))).toBeNull()
    expect(codeFromHash('#x=1')).toBeNull()
    expect(parsePlanFile('{"v":1}')).toBeNull()
    expect(parsePlanFile(JSON.stringify(planPayload(shantiVihar, newYearEvening, 'tiles')))).not.toBeNull()
  })

  it('opens on the day page from a volunteer card (B44)', () => {
    const link = 'https://melasafe.example/plan#p=abc_D-1'
    expect(dayLink(link)).toBe(link + '&day')
    expect(codeFromHash('#p=abc_D-1&day')).toBe('abc_D-1')
    expect(opensDay('#p=abc_D-1&day')).toBe(true)
    expect(opensDay('#p=abc_D-1')).toBe(false)
    expect(codeFromHash('#p=abc&other')).toBeNull()
  })

  it('gives no QR code for a link too long to scan', () => {
    expect(qrPath('x'.repeat(QR_MAX_CHARS + 1))).toBeNull()
  })
})
