import { describe, expect, it } from 'vitest'
import type { Frame } from '../shared/types'
import { advanceTime, formatClock, frameAt, interpolatePeople, roadLoadColor } from './playback'

const frame = (tSec: number, people: number[]): Frame => ({
  tSec,
  people: new Float32Array(people),
  cars: new Float32Array(0),
  peopleDensity: new Float32Array(people.length / 2),
  roadLoad: {},
})

const frames = [frame(0, [0, 0]), frame(60, [10, 0]), frame(120, [20, 0])]

describe('frameAt', () => {
  it('finds the frame at or before t, and how far to the next', () => {
    expect(frameAt(frames, 0)).toEqual({ index: 0, fraction: 0 })
    expect(frameAt(frames, 90)).toEqual({ index: 1, fraction: 0.5 })
    expect(frameAt(frames, 500)).toEqual({ index: 2, fraction: 0 })
    expect(frameAt(frames, -5)).toEqual({ index: 0, fraction: 0 })
  })
})

describe('interpolatePeople', () => {
  it('blends positions when both frames have the same people', () => {
    expect([...interpolatePeople(frames[0], frames[1], 0.25)]).toEqual([2.5, 0])
  })
  it('snaps to the earlier frame when the crowd size changed', () => {
    expect([...interpolatePeople(frames[0], frame(60, [5, 5, 9, 9]), 0.5)]).toEqual([0, 0])
  })
})

describe('advanceTime', () => {
  it('1x plays one simulated minute per real second', () => {
    expect(advanceTime(0, 1000, 1, 600)).toEqual({ t: 60, ended: false })
    expect(advanceTime(0, 1000, 16, 600)).toEqual({ t: 600, ended: true })
  })
})

describe('formatClock', () => {
  it('shows minutes and seconds, with hours when needed', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(125)).toBe('2:05')
    expect(formatClock(3725)).toBe('1:02:05')
  })
})

describe('roadLoadColor', () => {
  it('green below 0.5, amber below 0.8, red otherwise', () => {
    expect(roadLoadColor(0.2)).toBe(roadLoadColor(0.49))
    expect(roadLoadColor(0.5)).not.toBe(roadLoadColor(0.2))
    expect(roadLoadColor(0.8)).not.toBe(roadLoadColor(0.5))
    expect(roadLoadColor(1.4)).toBe(roadLoadColor(0.8))
  })
})
