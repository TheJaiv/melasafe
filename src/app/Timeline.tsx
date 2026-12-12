import { SPEEDS } from './playback'
import { clockAt } from './scenario'

/** Play / pause, speed and a scrubber with the time of day, laid over the bottom of the map (under it on a phone). */
export function Timeline(props: {
  t: number
  endSec: number
  /** "05:00": when the run starts, so it shows the time people know from the plan (B39), not minutes into the run. */
  startClock: string | undefined
  playing: boolean
  speed: number
  onPlay: () => void
  onPause: () => void
  onSpeed: (s: number) => void
  onSeek: (t: number) => void
}) {
  const { t, endSec, startClock, playing, speed } = props
  const at = (sec: number) => clockAt(startClock, sec / 60)
  return (
    <div className="timeline" role="group" aria-label="Playback">
      <button type="button" className="btn" onClick={playing ? props.onPause : props.onPlay} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(1, endSec)}
        step={1}
        value={Math.round(t)}
        aria-label="Time in the run"
        aria-valuetext={at(t)}
        onChange={(e) => props.onSeek(Number(e.target.value))}
      />
      <span className="clock">
        {at(t)} of {at(endSec)}
      </span>
      <div className="speeds" role="group" aria-label="Speed">
        {SPEEDS.map((s) => (
          <button
            type="button"
            key={s}
            className={s === speed ? 'tool tool-on' : 'tool'}
            aria-pressed={s === speed}
            title={`${s} simulated minute${s === 1 ? '' : 's'} per second`}
            onClick={() => props.onSpeed(s)}
          >
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}
