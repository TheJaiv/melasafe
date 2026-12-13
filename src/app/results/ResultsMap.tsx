import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toLatLng } from '../../shared/geo'
import type { Box, EventPlan, Layout, Scenario, SimResult, Vec2 } from '../../shared/types'
import { LayoutLayer } from '../Compare'
import { EventPlanLayer, MapFocus } from '../EventPlanLayer'
import { MapLegend, SpawnTags } from '../MapLegend'
import { MapView, useMap } from '../MapView'
import { SPEEDS, worstWindow } from '../playback'
import { endOf, PlaybackCanvas, usePlaybackClock } from '../PlaybackLayer'
import { MapGrab } from '../PrintPack'
import { clockAt } from '../scenario'
import { crowdCells, focusBox } from '../simple/crowd'
import { type ResultsPage, wholeRunSpeed } from './findings'

/** Fits the crowd, or the whole venue on the plan pages, whenever the page (and so the map's size) changes. */
function Fit({ layout, result, page }: { layout: Layout; result: SimResult | null; page: ResultsPage }) {
  const map = useMap()
  const crowd = page === 'result' || page === 'safer'
  useEffect(() => {
    if (!map) return
    const later = setTimeout(() => {
      map.resize()
      let box: Box = crowd && result ? focusBox(layout, crowdCells(result.frames, layout.walkArea)) : layout.walkArea
      // A long thin place (the Elphinstone platforms) would be a thread on a wide map: go to the worst spot instead.
      const area = layout.walkArea
      const tall = (area.max.y - area.min.y) / Math.max(1, area.max.x - area.min.x)
      if (crowd && result && tall > 2.5) {
        const { x, y } = result.metrics.peakDensityAt
        box = { min: { x: x - 45, y: y - 22 }, max: { x: x + 45, y: y + 22 } }
      }
      const sw = toLatLng(box.min, layout.origin)
      const ne = toLatLng(box.max, layout.origin)
      map.fitBounds([[sw.lng, sw.lat], [ne.lng, ne.lat]], { padding: crowd ? 8 : 24, maxZoom: 20, animate: false })
    }, 60)
    return () => clearTimeout(later)
  }, [map, result, crowd, layout])
  return null
}

/** Round the worst moment, again and again: what the result is about. */
function WorstMoment({ layout, scenario, result, controls, legend, onWhole }: Player & { onWhole: () => void }) {
  const { from, to } = useMemo(() => worstWindow(result.metrics.peakDensityAtSec, endOf(result)), [result])
  const { t, playing, setPlaying } = usePlaybackClock(to, result, { loopFrom: from, startSpeed: 1 })
  return (
    <>
      <PlaybackCanvas result={result} layout={layout} t={t} roads={scenario.cars + scenario.twoWheelers > 0} />
      {controls &&
        createPortal(
          <div className="rs-player" role="group" aria-label="The crowd on the map">
            <button type="button" className="btn btn-main" onClick={onWhole}>
              Run the whole event
            </button>
            <button type="button" className="btn" onClick={() => setPlaying(!playing)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <span className="rs-clock">{clockAt(scenario.startClock, t / 60)}</span>
            <span className="muted">around the worst moment</span>
            {legend}
          </div>,
          controls,
        )}
    </>
  )
}

/** From the first minute to the last, with the planner's timeline under the map (B41). */
function WholeEvent({ layout, scenario, result, controls, legend, onBack }: Player & { onBack: () => void }) {
  const { t, timeline } = usePlaybackClock(endOf(result), result, { startSpeed: wholeRunSpeed(scenario, SPEEDS), startClock: scenario.startClock })
  return (
    <>
      <PlaybackCanvas result={result} layout={layout} t={t} roads={scenario.cars + scenario.twoWheelers > 0} />
      {controls &&
        createPortal(
          <div className="rs-player">
            {timeline}
            <button type="button" className="btn" onClick={onBack}>
              Worst moment
            </button>
            {legend}
          </div>,
          controls,
        )}
    </>
  )
}
type Player = { layout: Layout; scenario: Scenario; result: SimResult; controls: HTMLElement | null; legend?: ReactNode }

/** The one map of the results: the crowd on Result and Make it safer, the plan's marks on On the day. It stays alive on the
 * pages without a map, because the printed plan takes its picture from it. */
export function ResultsMap({
  page,
  layout,
  scenario,
  result,
  plan,
  risk,
  focus,
  plain = false,
  note,
  onShowRealMap,
  controls,
  legend,
}: {
  page: ResultsPage
  layout: Layout
  scenario: Scenario
  result: SimResult | null
  plan: EventPlan | null
  risk?: { p: Vec2; label: string }
  focus: { p: Vec2; n: number } | null
  plain?: boolean
  note?: string
  onShowRealMap?: () => void
  controls: HTMLElement | null
  /** The colours, shown at the end of the player's row. */
  legend?: ReactNode
}) {
  const [whole, setWhole] = useState(false)
  const crowd = page === 'result' || page === 'safer'
  const moves = !!result && result.frames.length > 0
  return (
    <MapView origin={layout.origin} walkArea={layout.walkArea} plain={plain} note={note} onShowRealMap={onShowRealMap}>
      <LayoutLayer layout={layout} />
      <MapGrab />
      <SpawnTags layout={layout} />
      <Fit layout={layout} result={result} page={page} />
      {(crowd || page === 'day') && <MapLegend layout={layout} running={crowd && moves} plan={page === 'day' && !!plan} />}
      {crowd && moves && !whole && <WorstMoment layout={layout} scenario={scenario} result={result} controls={controls} legend={legend} onWhole={() => setWhole(true)} />}
      {crowd && moves && whole && <WholeEvent layout={layout} scenario={scenario} result={result} controls={controls} legend={legend} onBack={() => setWhole(false)} />}
      {page === 'day' && plan && (
        <>
          <EventPlanLayer plan={plan} layout={layout} risk={risk} />
          <MapFocus to={focus} layout={layout} />
        </>
      )}
    </MapView>
  )
}
