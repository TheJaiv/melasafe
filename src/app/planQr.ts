// B24: a QR code for the plan link, drawn as one SVG path (no network, no innerHTML).
import qrcode from 'qrcode-generator'
import { QR_MAX_CHARS } from './planLink'

/** The QR code's modules as an SVG path in a size x size box (4-module quiet zone included), or null when the link is too long. */
export function qrPath(text: string): { size: number; d: string } | null {
  if (text.length > QR_MAX_CHARS) return null
  try {
    const qr = qrcode(0, 'L')
    qr.addData(text, 'Byte')
    qr.make()
    const n = qr.getModuleCount()
    const q = 4
    let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`
    return { size: n + 2 * q, d }
  } catch {
    return null // too long for any QR version
  }
}

/** B44: a volunteer card prints its QR code 34 mm wide. Below 0.25 mm a module, a phone may not read it, so a longer link prints no code. */
export const CARD_QR_MAX_SIZE = 136

/** The QR code for a volunteer card, or null when it would be too fine to scan at card size. */
export function cardQr(text: string): { size: number; d: string } | null {
  const qr = qrPath(text)
  return qr && qr.size <= CARD_QR_MAX_SIZE ? qr : null
}
