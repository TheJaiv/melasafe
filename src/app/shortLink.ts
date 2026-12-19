// C26: short links. A visitor or plan link carries the whole plan in its hash, 800 to 1,800 characters, and its QR code is about 100
// squares wide. /api/short keeps that text and gives back an 11-character id, so the link is `/go#s=<id>` and the code is 29 squares
// wide. If the store is off, slow or full, the long link stays: nothing here can stop a link from being made. Small apart from
// planLink.ts's types because the visitor page loads it on a cheap phone.

export const SHORT_API = '/api/short'
/** The server turns away anything longer (its MAX_CODE_CHARS). */
const MAX_CODE_CHARS = 120_000
const TIMEOUT_MS = 6000
/** After the store fails or says no, links are not tried again for this long. */
const PAUSE_MS = 3 * 60_000
const PAUSE_BUSY_MS = 10 * 60_000

type Fetcher = typeof fetch

const LONG_LINK = /^(.+)#([vp])=([A-Za-z0-9_-]+)((?:&day)?)$/
const ID = /^[A-Za-z0-9_-]{11}$/

/** The id from a "#s=<id>" hash, or from "#s=<id>&day" (a volunteer card's link). Null for anything else. */
export const shortIdFromHash = (hash: string): string | null => /^#s=([A-Za-z0-9_-]{11})(?:&day)?$/.exec(hash)?.[1] ?? null

/** Is this link one of the short kind? */
export const isShortLink = (link: string): boolean => /#s=[A-Za-z0-9_-]{11}(?:&day)?$/.test(link)

let pausedUntil = 0
const ids = new Map<string, string>() // the long link's code -> its id, for this page

/** Forgets what was made and any pause. Tests only. */
export function resetShortLinks(): void {
  pausedUntil = 0
  ids.clear()
}

const shortened = (m: RegExpExecArray, id: string) => `${m[1]}#s=${id}${m[4]}`

/** The short form of a link made here, if it was shortened already on this page; no network. */
export function knownShort(link: string): string | null {
  const m = LONG_LINK.exec(link)
  const id = m && ids.get(m[3])
  return m && id ? shortened(m, id) : null
}

/**
 * The short form of `/go#v=<code>` or `/plan#p=<code>` (with `&day` kept), or the same link when it cannot be made: the store is off
 * (503), the plan is too big, the network failed. A failure is not tried again for a few minutes.
 */
export async function shortenLink(link: string, fetcher: Fetcher = (...a) => fetch(...a), now: () => number = Date.now): Promise<string> {
  const m = LONG_LINK.exec(link)
  if (!m) return link
  const known = knownShort(link)
  if (known) return known
  const code = m[3]
  if (code.length > MAX_CODE_CHARS || now() < pausedUntil) return link
  try {
    const res = await fetcher(SHORT_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) {
      if (res.status !== 400) pausedUntil = now() + (res.status === 429 ? PAUSE_BUSY_MS : PAUSE_MS)
      return link
    }
    const { id } = (await res.json()) as { id?: unknown }
    if (typeof id !== 'string' || !ID.test(id)) return link
    ids.set(code, id)
    return shortened(m, id)
  } catch {
    pausedUntil = now() + PAUSE_MS
    return link
  }
}

/** The text a short id stands for (what comes after "#v=" or "#p="), or null when there is none. Tries twice: a phone may be on a bad network. */
export async function expandShort(id: string, fetcher: Fetcher = (...a) => fetch(...a), wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<string | null> {
  if (!ID.test(id)) return null
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetcher(`${SHORT_API}?i=${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (res.status === 404 || res.status === 400) return null
      if (res.ok) {
        const { code } = (await res.json()) as { code?: unknown }
        return typeof code === 'string' && /^[A-Za-z0-9_-]+$/.test(code) ? code : null
      }
    } catch {
      // try again
    }
    if (attempt === 0) await wait(800)
  }
  return null
}
