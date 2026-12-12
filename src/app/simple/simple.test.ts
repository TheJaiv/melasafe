import { describe, expect, it } from 'vitest'
import { kartikPurnimaMorning, pushkarTemple } from '../../shared/examples'
import type { Layout } from '../../shared/types'
import { entranceQuestion } from '../entrances'
import { placeAt } from '../newPlace'
import { withBuildings } from '../tileBuildings'
import {
  answerMessage,
  destination,
  expertWouldReplace,
  headline,
  isRough,
  limitAssumes,
  notCounted,
  onOpenGround,
  parseCount,
  printNote,
  simpleScenario,
  theirFigure,
  waysIn,
  withChange,
  withDestination,
  withEdge,
  withEntrance,
  withQueue,
  withWayIn,
} from './simple'

const empty: Layout = placeAt(pushkarTemple, { name: 'Ramlila Ground, Delhi', lat: 28.64, lng: 77.24 })
const drawn = withWayIn(withDestination(empty, { x: 0, y: 0 }), { x: 100, y: 0 }, false)

describe('taps', () => {
  it('makes a 20 m square where people go, kept inside the area', () => {
    const t = destination(withDestination(empty, { x: 149, y: -200 }))!
    const xs = t.points.map((p) => p.x)
    const ys = t.points.map((p) => p.y)
    expect(Math.max(...xs) - Math.min(...xs)).toBe(20)
    expect(Math.max(...xs)).toBe(150)
    expect(Math.min(...ys)).toBe(-150)
  })

  it('keeps one destination however often it is tapped', () => {
    const twice = withDestination(withDestination(drawn, { x: 5, y: 5 }), { x: 30, y: 30 })
    expect(twice.elements.filter((e) => e.kind === 'target')).toHaveLength(1)
    expect(waysIn(twice)).toHaveLength(1)
  })

  it('moves the last way in, or adds another', () => {
    const moved = withWayIn(drawn, { x: -100, y: 0 }, false)
    expect(waysIn(moved).map((w) => w.points[0].x)).toEqual([-100])
    const two = withWayIn(moved, { x: 0, y: 100 }, true)
    expect(waysIn(two).map((w) => w.label)).toEqual(['Way in 1', 'Way in 2'])
  })

  it('ignores a tap outside the area and a double tap', () => {
    expect(withWayIn(drawn, { x: 400, y: 0 }, true)).toBe(drawn)
    expect(withWayIn(drawn, { x: 101, y: 0 }, true)).toBe(drawn)
  })

  it('puts the queue on the destination, and takes it off again', () => {
    expect(destination(withQueue(drawn, 40))!.throughputPerMin).toBe(40)
    expect('throughputPerMin' in destination(withQueue(withQueue(drawn, 40), null))!).toBe(false)
  })
})

describe('the way in (B37)', () => {
  const east = { x: drawn.elements[0].points[1].x, y: (drawn.elements[0].points[1].y + drawn.elements[0].points[2].y) / 2 }
  const north = { x: (drawn.elements[0].points[2].x + drawn.elements[0].points[3].x) / 2, y: drawn.elements[0].points[2].y }
  const gates = (l: Layout) => l.elements.filter((e) => e.kind === 'gate')

  it('a tap moves the entrance, adding keeps it, and a tap far from the edge is refused', () => {
    const one = withEntrance(drawn, east, false)!
    expect(gates(one)).toHaveLength(1)
    expect(entranceQuestion(one)).toBeNull()
    const movedOn = withEntrance(one, north, false)!
    expect(gates(movedOn).map((g) => g.label)).toEqual(['Entrance 1 (north side)'])
    expect(gates(withEntrance(one, north, true)!)).toHaveLength(2)
    expect(withEntrance(drawn, { x: 140, y: 140 }, false)).toBeNull()
  })

  it('picking the place again, or another edge for it, asks again', () => {
    const one = withEntrance(drawn, east, false)!
    expect(entranceQuestion(withDestination(one, { x: -50, y: -50 }))).not.toBeNull()
    expect(entranceQuestion(withEdge(one, [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 30 }]))).not.toBeNull()
  })
})

describe('numbers', () => {
  it('reads a typed head-count', () => {
    expect(parseCount(' 5,000 ')).toBe(5000)
    expect(parseCount('0')).toBeNull()
    expect(parseCount('2.5')).toBeNull()
    expect(parseCount('many')).toBeNull()
  })

  it('counts everyone on foot, in a rush, over the hours picked', () => {
    const s = simpleScenario(800, 2, '17:30')
    expect(s).toMatchObject({ walkers: 800, cars: 0, twoWheelers: 0, mode: 'rush', arrivalEndMin: 120, durationMin: 150, startClock: '17:30' })
    expect(simpleScenario(800, 1, '').startClock).toBe('18:00')
  })
})

describe('honesty', () => {
  it('lists what a rough drawing leaves out', () => {
    const lines = notCounted(drawn, simpleScenario(800, 1, '18:00'))
    expect(lines[0]).toMatch(/^Walls, gates, barriers and stalls: none are drawn\. .*open ground/)
    expect(lines.join(' ')).toMatch(/Cars.*on foot/)
    expect(lines.join(' ')).toMatch(/queue/)
    expect(notCounted(withQueue(drawn, 40), simpleScenario(800, 1, '18:00')).join(' ')).not.toMatch(/queue/)
  })

  it('does not say walls or cars are missing on the Pushkar example', () => {
    const text = notCounted(pushkarTemple, kartikPurnimaMorning).join(' ')
    expect(text).not.toMatch(/wall|gate|Cars|queue|open ground/i)
    expect(text).toMatch(/Barriers/)
  })

  it('never shows a rough drawing as plainly safe', () => {
    expect(isRough(drawn)).toBe(true)
    expect(isRough(pushkarTemple)).toBe(false)
    expect(headline('safe', true)).toBe('No crush risk found in this rough check')
    expect(headline('unsafe', true)).toBe('Not safe')
  })

  it('with only an entrance marked (B37) it is still a rough check, and says what is walled', () => {
    const entered = withEntrance(drawn, { x: drawn.elements[0].points[1].x, y: 0 }, false)!
    expect(isRough(entered)).toBe(true)
    const [shapes] = notCounted(entered, simpleScenario(800, 1, '18:00'), true)
    expect(shapes).toMatch(/^Walls, barriers and stalls: none are drawn\. The place people go is walled, with the entrances marked\. Buildings from the map do block/)
    expect(onOpenGround('About 900 people', true, true)).toBe('About 900 people, by the entrances you marked, with no other walls counted')
  })

  it('says under the safe number what it assumes: the size of the place and how long people stay (B39)', () => {
    expect(limitAssumes(drawn)).toBe('Assumes a 20 × 20 m spot and that each person stays 5 minutes.')
    const building = withEdge(drawn, [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 40 }, { x: 0, y: 40 }])
    expect(limitAssumes(building)).toBe('Assumes the marked place, about 2,400 m², is all open inside, and that each person stays 5 minutes.')
  })

  it('says beside the number that it was worked out on open ground', () => {
    expect(onOpenGround('About 900 people')).toBe('About 900 people, on open ground')
    expect(onOpenGround('checking')).toBe('checking')
    expect(onOpenGround(null)).toBeNull()
  })

  it('calls a typed queue rate the person’s figure, and the example’s ours', () => {
    const line = 'which lets in 30 a minute (our assumption)'
    expect(theirFigure(line, false)).toBe('which lets in 30 a minute (your figure)')
    expect(theirFigure(line, true)).toBe(line)
  })

  it('puts what was not counted and the disclaimer in the message', () => {
    const card = { word: 'Safe', crowd: 'for 800 people', limit: 'checking', risk: null, cause: null, parking: null }
    const msg = answerMessage('Ground', 'Not safe', card, ['Have 4 volunteers in place.'], ['Walls: none are drawn.'])
    expect(msg).toContain('1. Have 4 volunteers in place.')
    expect(msg).toContain('- Walls: none are drawn.')
    expect(msg).toContain('Does not certify an event as safe.')
    expect(msg).not.toContain('checking')
  })
})

describe('opening the Expert view', () => {
  it('asks only when a different drawing of the person’s own would be lost', () => {
    const other = withDestination(empty, { x: 50, y: 50 })
    expect(expertWouldReplace(null, drawn)).toBe(false)
    expect(expertWouldReplace(pushkarTemple, drawn)).toBe(false) // the untouched example, saved on first visit
    expect(expertWouldReplace(empty, drawn)).toBe(false)
    expect(expertWouldReplace(drawn, drawn)).toBe(false)
    expect(expertWouldReplace(other, drawn)).toBe(true)
  })
})

describe('with the map’s buildings in the run', () => {
  const bare: Layout = { version: 1, name: 'x', origin: { lat: 0, lng: 0 }, walkArea: { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } }, elements: [], roads: { nodes: [], segments: [] } }

  it('no longer says the crowd walks over buildings', () => {
    const [shapes] = notCounted(bare, simpleScenario(100, 1, '18:00'), true)
    expect(shapes).toContain('Buildings from the map do block the crowd here')
    expect(shapes).not.toContain('open ground')
    expect(onOpenGround('About 500 people', true)).toBe('About 500 people, with no walls or gates counted')
  })
})


describe('taking a change from Make it safer', () => {
  const scenario = simpleScenario(5000, 1, '18:00')
  const run = { layout: drawn, scenario, example: false, changes: [] as string[] }
  const fix = { kind: 'stagger-arrivals' as const, targetId: 'arrivals', params: {}, description: 'Let people in over 2 hours' }
  const walked = withBuildings(drawn, [[{ x: 60, y: 60 }, { x: 80, y: 60 }, { x: 80, y: 80 }]])
  const metrics = { peakDensity: 1, minutesAboveDanger: 0, maxJamLengthM: 0, avgCarDelayMin: 0, timeToClearMin: 1, peakDensityAt: { x: 0, y: 0 }, peakDensityAtSec: 0 }

  it('runs the changed event, keeps the drawing free of map buildings, and can be undone', () => {
    const slower = { ...scenario, arrivalEndMin: 120 }
    const next = withChange(run, { fix, layout: walked, metrics, score: 1, scenario: slower })
    expect(next.scenario).toBe(slower)
    expect(next.layout.elements).toEqual(drawn.elements)
    expect(next.changes).toEqual(['Let people in over 2 hours'])
    expect(next.before).toBe(run)
  })

  it('keeps the numbers when the change is to the place, and stacks changes', () => {
    const once = withChange(run, { fix, layout: walked, metrics, score: 1 })
    const twice = withChange(once, { fix: { ...fix, description: 'Second' }, layout: walked, metrics, score: 1 })
    expect(twice.scenario).toBe(scenario)
    expect(twice.changes).toEqual(['Let people in over 2 hours', 'Second'])
    expect(twice.before).toBe(once)
  })
})

describe('the WhatsApp message', () => {
  it('keeps the condition the verdict rests on beside it', () => {
    const card = { crowd: 'for 2,000 people', limit: null, risk: null, parking: null, cause: null }
    const text = answerMessage('Ramlila', 'Tight', card as never, [], [], ['Cap it'])
    expect(text).toContain('Tight, for 2,000 people.\nOnly if you do this: Cap it.')
    expect(answerMessage('Ramlila', 'Tight', card as never, [], [])).not.toContain('Only if')
  })
})

describe('the printed note', () => {
  it('says the plan holds only with the changes taken', () => {
    expect(printNote([], ['Cap it'])).toBe('Only if you do this: Cap it.')
    expect(printNote([])).toBe('')
  })
})
