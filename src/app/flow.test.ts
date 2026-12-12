import { describe, expect, it } from 'vitest'
import { EXAMPLE_HREF, PLAN_HREF, route } from './flow'
import { STEPS } from './Steps'

describe('pages', () => {
  it('opens the front page at /', () => {
    expect(route('/', '')).toBe('home')
    expect(route('', '')).toBe('home')
  })

  it('opens the tool at /plan, with or without a demo', () => {
    expect(route('/plan', '')).toBe('plan')
    expect(route('/plan/', '')).toBe('plan')
    expect(route('/plan', '?demo=pushkar')).toBe('plan')
  })

  it('opens the simple check at /check (B26)', () => {
    expect(route('/check', '')).toBe('check')
    expect(route('/check/', '')).toBe('check')
  })

  it('keeps old /?demo= links working', () => {
    expect(route('/', '?demo=society')).toBe('plan')
  })

  it('keeps /demos and /status', () => {
    expect(route('/demos', '')).toBe('demos')
    expect(route('/status/', '')).toBe('status')
  })

  it('sends unknown paths to the front page', () => {
    expect(route('/nope', '')).toBe('home')
  })

  it('links the example to the Pushkar demo inside the tool', () => {
    expect(PLAN_HREF).toBe('/plan')
    expect(EXAMPLE_HREF).toBe('/plan?demo=pushkar')
    expect(route(EXAMPLE_HREF.split('?')[0], '?' + EXAMPLE_HREF.split('?')[1])).toBe('plan')
  })
})

describe('three steps', () => {
  it('are Your place, Your event and Your plan', () => {
    expect(STEPS.map((s) => s.label)).toEqual(['Your place', 'Your event', 'Your plan'])
  })
})
