import { describe, expect, it } from 'vitest'
import { HINTS, HINTS_KEY, dismissHint, readDismissed } from './hints'
import { STEPS } from './Steps'

function fakeStorage(initial?: string): Pick<Storage, 'getItem' | 'setItem'> & { value: string | null } {
  const s = {
    value: initial ?? null,
    getItem: () => s.value,
    setItem: (_k: string, v: string) => {
      s.value = v
    },
  }
  return s
}

describe('first-run hints', () => {
  it('has one short line for every step', () => {
    for (const step of STEPS) {
      expect(HINTS[step.id].length).toBeGreaterThan(10)
      expect(HINTS[step.id].length).toBeLessThanOrEqual(90)
      expect(HINTS[step.id]).not.toBe(step.hint)
    }
  })

  it('starts with nothing dismissed', () => {
    expect(readDismissed(fakeStorage())).toEqual([])
    expect(readDismissed(null)).toEqual([])
  })

  it('remembers a dismissed step under one key, and keeps the others', () => {
    const s = fakeStorage()
    expect(dismissHint(s, 'place')).toEqual(['place'])
    expect(dismissHint(s, 'event')).toEqual(['place', 'event'])
    expect(dismissHint(s, 'place')).toEqual(['place', 'event'])
    expect(JSON.parse(s.value!)).toEqual(['place', 'event'])
    expect(readDismissed(s)).toEqual(['place', 'event'])
    expect(HINTS_KEY).toBe('melasafe.hints.v1')
  })

  it('ignores broken or wrong storage contents', () => {
    expect(readDismissed(fakeStorage('not json'))).toEqual([])
    expect(readDismissed(fakeStorage('{"a":1}'))).toEqual([])
    expect(readDismissed(fakeStorage('["event", 4, "draw"]'))).toEqual(['event'])
  })

  it('still works when storage throws (blocked)', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readDismissed(blocked)).toEqual([])
    expect(dismissHint(blocked, 'plan')).toEqual(['plan'])
  })
})
