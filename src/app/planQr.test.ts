import { describe, expect, it } from 'vitest'
import { CARD_QR_MAX_SIZE, cardQr, qrPath } from './planQr'

describe('cardQr (B44)', () => {
  it('draws a short plan link small enough to scan on a volunteer card', () => {
    const link = `https://melasafe-woad.vercel.app/plan#p=${'a'.repeat(1000)}&day`
    const qr = cardQr(link)
    expect(qr).not.toBeNull()
    expect(qr!.size).toBeLessThanOrEqual(CARD_QR_MAX_SIZE)
  })

  it('prints no code when the link would need modules too fine for 34 mm', () => {
    const link = `https://melasafe-woad.vercel.app/plan#p=${'a'.repeat(1700)}&day`
    expect(qrPath(link)!.size).toBeGreaterThan(CARD_QR_MAX_SIZE)
    expect(cardQr(link)).toBeNull()
  })
})
