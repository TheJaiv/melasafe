import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { trainedPick, trainedPicks, type TrainedPick } from '../demos/trainedPicks'
import { TrainedPickRow } from './TrainedPickRow'

const row = (pick: TrainedPick | null, canCheck = true) =>
  renderToStaticMarkup(createElement(TrainedPickRow, { pick, canCheck, open: false, onCheck: () => {} }))

describe('TrainedPickRow (B43)', () => {
  it('shows the pick from trainedPicks.json, with its fix and a Check this button', () => {
    const pick = trainedPick('example-temple')!
    expect(pick.valid).toBe(true)
    const html = row(pick)
    expect(html).toContain('Our trained model suggests:')
    expect(html).toContain(pick.fix!.description)
    expect(html).toContain('Check this')
    expect(html).toContain('Picked ahead of time on a laptop')
  })

  it('says an invalid pick does not fit, with no button', () => {
    const invalid = Object.values(trainedPicks.picks).find((p) => !p.valid)!
    const html = row(invalid)
    expect(html).toContain('does not fit this layout')
    expect(html).not.toContain('Check this')
  })

  it('shows nothing for a demo with no pick, or a place of your own', () => {
    expect(row(null)).toBe('')
    expect(trainedPick('not-a-demo')).toBeNull()
  })

  it('never shows the model’s own why, whose numbers are its guess (C20)', () => {
    const pick = trainedPick('example-temple')!
    expect(pick.why).toMatch(/\d/)
    expect(row(pick)).not.toContain(pick.why)
  })
})
