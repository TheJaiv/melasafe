import { describe, expect, it, vi } from 'vitest'
import { exampleTemple, exampleEveningRush } from '../shared/examples'
import { ensureEvent, eventFor, keyFor, rememberEvent, sendingLink } from './liveEvent'
import { packJson, planPayload, unpackJson } from './planLink'
import { visitorLink, type VisitorPayload } from './visitorLink'

const EVENT = 'AAAAbbbbCCCCdddd'
const KEY = 'k'.repeat(43)

const storage = () => {
  const items = new Map<string, string>()
  return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) }
}
const answers = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

const visitor: VisitorPayload = {
  v: 1,
  kind: 'visitor',
  event: 'Evening',
  place: exampleTemple.name,
  start: '18:00',
  origin: exampleTemple.origin,
  spot: [],
  from: [],
  dropoffs: [],
  exits: [],
  quiet: [],
  waysIn: [],
  parking: [],
  posts: [],
  endMin: 60,
  levels: [],
  carsWithoutSpace: 0,
  live: EVENT,
}

describe('the live event of a place (B53)', () => {
  it('is made once, and survives a reload and a redraw of the place', async () => {
    const store = storage()
    const fetcher = answers(200, { event: EVENT, key: KEY })
    const [a, b] = await Promise.all([ensureEvent(exampleTemple, fetcher, store), ensureEvent(exampleTemple, fetcher, store)])
    expect(a).toEqual({ state: 'on', event: EVENT, key: KEY })
    expect(b).toEqual(a)
    expect(await ensureEvent({ name: exampleTemple.name, origin: { ...exampleTemple.origin } }, fetcher, store)).toEqual(a)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('takes the event a plan link carries, without a key', async () => {
    const store = storage()
    rememberEvent(exampleTemple, EVENT, store)
    rememberEvent(exampleTemple, '<bad>', store)
    const fetcher = answers(200, {})
    expect(await ensureEvent(exampleTemple, fetcher, store)).toEqual({ state: 'on', event: EVENT, key: null })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('says when live alerts are off, and tries again after a failure', async () => {
    const store = storage()
    const place = { ...exampleTemple, name: 'Another place' }
    expect(await ensureEvent(place, answers(503, { error: 'live alerts are off' }), store)).toEqual({ state: 'off' })
    expect(await ensureEvent(place, answers(502, {}), store)).toEqual({ state: 'failed' })
    expect(eventFor(place, store)).toBeNull()
    expect(await ensureEvent(place, answers(200, { event: EVENT, key: KEY }), store)).toMatchObject({ state: 'on' })
  })

  it('keeps the key out of the plan link and the visitor link; only the sending link has it', async () => {
    const store = storage()
    await ensureEvent(exampleTemple, answers(200, { event: EVENT, key: KEY }), store)
    const plan = planPayload(exampleTemple, exampleEveningRush, 'tiles', { live: eventFor(exampleTemple, store) })
    expect(plan.live).toBe(EVENT)
    expect(JSON.stringify(await unpackJson(await packJson(plan)))).not.toContain(KEY)
    const link = await visitorLink('https://example.test', visitor)
    expect(JSON.stringify(await unpackJson(link.split('#v=')[1]))).not.toContain(KEY)
    expect(await sendingLink('https://example.test', visitor, keyFor(EVENT, store)!)).toBe(`https://example.test/go#v=${link.split('#v=')[1]}&k=${KEY}`)
  })
})
