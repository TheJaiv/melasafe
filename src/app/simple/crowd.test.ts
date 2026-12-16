import { describe, expect, it } from 'vitest'
import type { Layout } from '../../shared/types'
import { crowdCells, focusBox, placeLabels, scaleBar, shade, squarePaths } from './crowd'

const area = { min: { x: -150, y: -150 }, max: { x: 150, y: 150 } }
const frame = (tSec: number, people: [number, number, number][]) => ({
  tSec,
  people: new Float32Array(people.flatMap(([x, y]) => [x, y])),
  peopleDensity: new Float32Array(people.map((p) => p[2])),
})

describe('crowdCells', () => {
  it('counts the minutes each square was crowded, once per frame', () => {
    const cells = crowdCells(
      [
        frame(0, [
          [1, 1, 6],
          [1.5, 1.5, 4], // same square: counted once
          [11, 1, 3.5],
          [21, 1, 1], // calm: walked here, never crowded
        ]),
        frame(30, [[1, 1, 4]]),
      ],
      area,
    )
    expect(cells).toEqual([
      { x: 0, y: 0, danger: 0.5, busy: 1 },
      { x: 10, y: 0, danger: 0, busy: 0.5 },
      { x: 20, y: 0, danger: 0, busy: 0 },
    ])
  })

  it('ignores people outside the area, and a run with no frames', () => {
    expect(crowdCells([frame(0, [[400, 0, 8]]), frame(10, [])], area)).toEqual([])
    expect(crowdCells([], area)).toEqual([])
  })
})

describe('the picture', () => {
  const layout = (points: { x: number; y: number }[]): Layout => ({
    version: 1,
    name: 'x',
    origin: { lat: 0, lng: 0 },
    walkArea: area,
    elements: [{ id: 't', kind: 'target', points }],
    roads: { nodes: [], segments: [] },
  })

  it('is a square around the content, inside the area', () => {
    expect(focusBox(layout([{ x: 0, y: 0 }]), [])).toEqual({ min: { x: -40, y: -40 }, max: { x: 40, y: 40 } })
    const corner = focusBox(layout([{ x: 148, y: 148 }]), [])
    expect(corner).toEqual({ min: { x: 70, y: 70 }, max: { x: 150, y: 150 } })
  })

  it('grows to hold what is crowded, never past the area', () => {
    const b = focusBox(layout([{ x: 0, y: 0 }]), [
      { x: -150, y: 0, danger: 1, busy: 1 },
      { x: 148, y: 0, danger: 0, busy: 1 },
    ])
    expect(b).toEqual(area)
  })

  it('takes in the ways in only when nowhere got crowded', () => {
    const l = layout([{ x: 0, y: 0 }])
    l.elements.push({ id: 's', kind: 'spawn', points: [{ x: 120, y: 0 }] })
    expect(focusBox(l, []).max.x).toBe(140)
    expect(focusBox(l, [{ x: 0, y: 0, danger: 0, busy: 1 }]).max.x).toBeLessThan(60)
  })

  it('shortens names, and drops one that would cover another', () => {
    const box = { min: { x: 0, y: 0 }, max: { x: 100, y: 100 } }
    const labels = placeLabels(
      [
        { p: { x: 10, y: 50 }, text: 'Sanctum (darshan)' },
        { p: { x: 12, y: 51 }, text: 'Main steps' },
        { p: { x: 95, y: 10 }, text: 'Way in 1' },
        { p: { x: 300, y: 10 }, text: 'Off the picture' },
      ],
      box,
      4,
    )
    expect(labels.map((l) => [l.text, l.left])).toEqual([
      ['Sanctum', false],
      ['Way in 1', true],
    ])
  })

  it('shades longer crushes darker and picks a round scale bar', () => {
    expect(shade(10, 10)).toBe(1)
    expect(shade(5, 10)).toBe(0.7)
    expect(scaleBar(100)).toBe(20)
    expect(scaleBar(300)).toBe(50)
  })
})

describe('squarePaths', () => {
  it('joins neighbours of one colour in a row and keeps the others apart', () => {
    const calm = { danger: 0, busy: 0 }
    const paths = squarePaths([
      { x: 2, y: 0, ...calm },
      { x: 0, y: 0, ...calm },
      { x: 6, y: 0, ...calm },
      { x: 4, y: 0, danger: 3, busy: 3 },
    ])
    expect(paths).toEqual([
      { fill: '#8a8a82', opacity: 0.14, d: 'M0 -2h4v2h-4zM6 -2h2v2h-2z' },
      { fill: '#d0021b', opacity: 1, d: 'M4 -2h2v2h-2z' },
    ])
  })
})
