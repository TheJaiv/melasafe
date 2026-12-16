import type { Box, Layout, SimResult } from '../shared/types'
import { boxRound, crowdCells, mapBox } from './simple/crowd'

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
  let box = mapBox(before.layout, cells, metrics.peakDensityAt)
  // In a long thin place that is only the old worst spot: take in the new one when there is still a crush there.
  const now = after.result.metrics
  const { x, y } = now.peakDensityAt
  if (now.minutesAboveDanger > 0 && (x < box.min.x || x > box.max.x || y < box.min.y || y > box.max.y)) {
    const there = boxRound({ x, y })
    box = {
      min: { x: Math.min(box.min.x, there.min.x), y: Math.min(box.min.y, there.min.y) },
      max: { x: Math.max(box.max.x, there.max.x), y: Math.max(box.max.y, there.max.y) },
    }
  }
  return { box, startSec: Math.max(0, metrics.peakDensityAtSec - LEAD_SEC) }
}
