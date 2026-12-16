import type { Box, Layout, SimResult } from '../shared/types'
import { crowdCells, mapBox } from './simple/crowd'

/** How long before the worst moment the two maps start: the crowd is seen packing on one side and not on the other. */
const LEAD_SEC = 2 * 60

interface Run {
  layout: Layout
  result: SimResult
}

/** What both maps of a comparison show first (B49): the crush of the plan as it is now, two minutes before its worst moment. Where
 * the change only moves the crowd somewhere else, that place is in view too, so it never looks gone when it is not. */
export function compareView(before: Run, after: Run): { box: Box; startSec: number } {
  const { metrics, frames } = before.result
  const area = before.layout.walkArea
  const cells = [...crowdCells(frames, area), ...crowdCells(after.result.frames, area).filter((c) => c.danger)]
  return { box: mapBox(before.layout, cells, metrics.peakDensityAt), startSec: Math.max(0, metrics.peakDensityAtSec - LEAD_SEC) }
}
