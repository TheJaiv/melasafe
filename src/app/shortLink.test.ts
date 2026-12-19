import { beforeEach, describe, expect, it } from 'vitest'
import { codeFromHash, dayLink, opensDay } from './planLink'
import { expandShort, isShortLink, knownShort, resetShortLinks, shortenLink, shortIdFromHash } from './shortLink'

const ID = 'Ab3dE9xQ-_k'
const LONG_GO = 'https://melasafe.example/go#v=' + 'a1B2_-'.repeat(200)
const LONG_PLAN = 'https://melasafe.example/plan#p=' + 'x9Y8'.repeat(300)

/** A fake fetch: records what it was asked and answers from `reply`. */
function fake(reply: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = []
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return reply(url, init)
  }) as typeof fetch
  return { fetcher, calls }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(resetShortLinks)

describe('short links (C26)', () => {
  it('turns a visitor link and a plan link into /go#s= and /plan#s=, and a volunteer card link keeps its &day', async () => {
    const { fetcher, calls } = fake(() => json({ id: ID }))
    expect(await shortenLink(LONG_GO, fetcher)).toBe(`https://melasafe.example/go#s=${ID}`)
    expect(await shortenLink(LONG_PLAN, fetcher)).toBe(`https://melasafe.example/plan#s=${ID}`)
    expect(await shortenLink(dayLink(LONG_PLAN + 'z'), fetcher)).toBe(`https://melasafe.example/plan#s=${ID}&day`)
    // The text sent is exactly what comes after "#v=" or "#p=", as JSON in the body, never in the URL.
    expect(calls[0].url).toBe('/api/short')
    expect(JSON.parse(calls[0].init!.body as string)).toEqual({ code: LONG_GO.split('#v=')[1] })
    expect(calls[1].init!.method).toBe('POST')
  })

  it('the short links are what a QR code wants: well under 60 characters', async () => {
    const { fetcher } = fake(() => json({ id: ID }))
    const link = await shortenLink('https://melasafe-woad.vercel.app/go#v=' + 'a'.repeat(1000), fetcher)
    expect(link.length).toBeLessThan(60)
    expect(isShortLink(link)).toBe(true)
    expect(isShortLink(LONG_GO)).toBe(false)
  })

  it('asks once for a link, then knows it with no network', async () => {
    const { fetcher, calls } = fake(() => json({ id: ID }))
    expect(knownShort(LONG_GO)).toBeNull()
    await shortenLink(LONG_GO, fetcher)
    expect(knownShort(LONG_GO)).toBe(`https://melasafe.example/go#s=${ID}`)
    await shortenLink(LONG_GO, fetcher)
    expect(calls).toHaveLength(1)
  })

  it('leaves links alone that are not a plan or visitor link: the sending link, a short link, a demo link', async () => {
    const { fetcher, calls } = fake(() => json({ id: ID }))
    for (const link of [LONG_GO + '&k=' + 'K'.repeat(43), `https://melasafe.example/go#s=${ID}`, 'https://melasafe.example/plan?demo=pushkar', 'nonsense']) {
      expect(await shortenLink(link, fetcher)).toBe(link)
    }
    expect(calls).toHaveLength(0)
  })

  it('keeps the long link when the store is off (503), too busy (429), down (502), unreachable or slow', async () => {
    for (const reply of [() => json({ error: 'off' }, 503), () => json({ error: 'busy' }, 429), () => json({ error: 'down' }, 502), () => Promise.reject(new TypeError('offline'))]) {
      resetShortLinks()
      expect(await shortenLink(LONG_GO, fake(reply).fetcher)).toBe(LONG_GO)
    }
  })

  it('keeps the long link when the answer is not an id', async () => {
    for (const body of [{}, { id: 7 }, { id: 'short' }, { id: 'has spaces!!' }]) {
      resetShortLinks()
      expect(await shortenLink(LONG_GO, fake(() => json(body)).fetcher)).toBe(LONG_GO)
    }
  })

  it('after a failure it does not ask again for a few minutes, then it does', async () => {
    let t = 1_000_000
    const { fetcher, calls } = fake(() => json({ error: 'off' }, 503))
    await shortenLink(LONG_GO, fetcher, () => t)
    await shortenLink(LONG_PLAN, fetcher, () => t + 60_000)
    expect(calls).toHaveLength(1)
    t += 4 * 60_000
    await shortenLink(LONG_PLAN, fetcher, () => t)
    expect(calls).toHaveLength(2)
  })

  it('does not even ask for a plan too big for the store', async () => {
    const { fetcher, calls } = fake(() => json({ id: ID }))
    const huge = 'https://melasafe.example/plan#p=' + 'a'.repeat(120_001)
    expect(await shortenLink(huge, fetcher)).toBe(huge)
    expect(calls).toHaveLength(0)
  })

  it('a 400 (the server did not like this one plan) does not stop other links', async () => {
    const answers = [json({ error: 'no' }, 400), json({ id: ID })]
    const { fetcher } = fake(() => answers.shift()!)
    expect(await shortenLink(LONG_GO, fetcher)).toBe(LONG_GO)
    expect(await shortenLink(LONG_PLAN, fetcher)).toBe(`https://melasafe.example/plan#s=${ID}`)
  })
})

describe('opening a short link (C26)', () => {
  it('reads the id from the hash, with or without &day, and nothing else', () => {
    expect(shortIdFromHash(`#s=${ID}`)).toBe(ID)
    expect(shortIdFromHash(`#s=${ID}&day`)).toBe(ID)
    for (const h of ['', '#s=', '#s=short', `#s=${ID}x`, `#s=${ID}&other`, `#v=${ID}`, `#p=${ID}`, `#s=${ID}&k=1`]) expect(shortIdFromHash(h), h).toBeNull()
  })

  it('a short hash is not a long code, and the day page still opens from a short card link', () => {
    expect(codeFromHash(`#s=${ID}`)).toBeNull()
    expect(opensDay(`#s=${ID}&day`)).toBe(true)
    expect(opensDay(`#s=${ID}`)).toBe(false)
    expect(opensDay('#p=abc&day')).toBe(true)
  })

  it('gives the text back, asking by id in the URL', async () => {
    const { fetcher, calls } = fake(() => json({ code: 'abc_-123' }))
    expect(await expandShort(ID, fetcher)).toBe('abc_-123')
    expect(calls[0].url).toBe(`/api/short?i=${ID}`)
  })

  it('gives null for a link the server does not know or a made-up id, without retrying', async () => {
    const { fetcher, calls } = fake(() => json({ error: 'not found' }, 404))
    expect(await expandShort(ID, fetcher)).toBeNull()
    expect(await expandShort('nope', fetcher)).toBeNull()
    expect(calls).toHaveLength(1)
  })

  it('tries a second time when the network fails or the store hiccups, then gives up', async () => {
    const answers: (() => Response | Promise<Response>)[] = [() => Promise.reject(new TypeError('offline')), () => json({ code: 'abc' })]
    expect(await expandShort(ID, fake(() => answers.shift()!()).fetcher, async () => {})).toBe('abc')
    const { fetcher, calls } = fake(() => json({ error: 'down' }, 502))
    expect(await expandShort(ID, fetcher, async () => {})).toBeNull()
    expect(calls).toHaveLength(2)
  })

  it('refuses an answer that is not a code', async () => {
    expect(await expandShort(ID, fake(() => json({ code: 'not a code!' })).fetcher, async () => {})).toBeNull()
    expect(await expandShort(ID, fake(() => json({ code: 5 })).fetcher, async () => {})).toBeNull()
  })
})
