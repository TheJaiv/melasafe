import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { toLatLng } from '../../shared/geo'
import type { Layout, Scenario, SimResult } from '../../shared/types'
import { EventPlanLayer } from '../EventPlanLayer'
import { useMap } from '../MapView'
import { worstWindow } from '../playback'
import { endOf, PlaybackCanvas, usePlaybackClock } from '../PlaybackLayer'
import { clockAt } from '../scenario'
import { crowdCells, focusBox } from './crowd'

/** Moves the map in on the part where the crowd is, once per run. */
function ZoomToCrowd({ layout, result }: { layout: Layout; result: SimResult }) {
  const map = useMap()
  useEffect(() => {
    if (!map) return
    const box = focusBox(layout, crowdCells(result.frames, layout.walkArea))
    const sw = toLatLng(box.min, layout.origin)
    const ne = toLatLng(box.max, layout.origin)
    // After MapView's own move to the whole area, which runs in the same turn when the map has just loaded.
    const later = setTimeout(() => map.fitBounds([[sw.lng, sw.lat], [ne.lng, ne.lat]], { padding: 8, maxZoom: 20, animate: false }), 0)
    return () => clearTimeout(later)
  }, [map, result])
  return null
}

/** The crowd moving on the answer's own map (B40): the run the answer is about, again and again from 5 minutes before its worst
 * moment, with the Full planner's canvas and clock. "The plan" shows the plan's marks instead. Goes inside PlaceMap; its buttons go
 * into `controls`, under the map, so they never cover the map or its credit. */
export function CrowdPlayer({
  layout,
  scenario,
  result,
  plan,
  risk,
  controls,
}: {
  layout: Layout
  scenario: Scenario
  result: SimResult
  plan: Parameters<typeof EventPlanLayer>[0]['plan']
  risk: Parameters<typeof EventPlanLayer>[0]['risk']
  controls: HTMLElement | null
}) {
  const [view, setView] = useState<'crowd' | 'plan'>('crowd')
  const { from, to } = useMemo(() => worstWindow(result.metrics.peakDensityAtSec, endOf(result)), [result])
  const { t, playing, setPlaying, speed, setSpeed } = usePlaybackClock(to, result, { loopFrom: from, startSpeed: 1 })
  const cars = scenario.cars + scenario.twoWheelers > 0
  const showCrowd = view === 'crowd' && result.frames.length > 0
  return (
    <>
      <ZoomToCrowd layout={layout} result={result} />
      {showCrowd ? <PlaybackCanvas result={result} layout={layout} t={t} roads={cars} /> : <EventPlanLayer plan={plan} layout={layout} risk={risk} />}
      {controls && result.frames.length > 0 && createPortal(
        <div className="crowd-player" role="group" aria-label="The crowd on the map">
          <div className="crowd-player-views" role="group" aria-label="Show">
            <button type="button" className={view === 'crowd' ? 'tool tool-on' : 'tool'} aria-pressed={view === 'crowd'} onClick={() => setView('crowd')}>
              The crowd
            </button>
            <button type="button" className={view === 'plan' ? 'tool tool-on' : 'tool'} aria-pressed={view === 'plan'} onClick={() => setView('plan')}>
              The plan
            </button>
          </div>
          {showCrowd && (
            <>
              <button type="button" className="btn" onClick={() => setPlaying(!playing)}>
                {playing ? 'Pause' : 'Play'}
              </button>
              <span className="clock">{clockAt(scenario.startClock, t / 60)}</span>
              {[1, 4].map((s) => (
                <button type="button" key={s} className={s === speed ? 'tool tool-on' : 'tool'} aria-pressed={s === speed} aria-label={`Speed ${s}`} onClick={() => setSpeed(s)}>
                  {s}×
                </button>
              ))}
            </>
          )}
        </div>,
        controls,
      )}
    </>
  )
}

/** What the dots mean, under the map. */
export function CrowdKey() {
  return (
    <p className="small crowd-player-key">
      Each dot is a person, around the worst moment of the run. <span className="crowd-dot crowd-dot-free" /> comfortable <span className="crowd-dot crowd-dot-busy" /> crowded{' '}
      <span className="crowd-dot crowd-dot-danger" /> crush risk, 5 or more per m²
    </p>
  )
}
