import { formatClock, SPEEDS } from './playback'

/** Play / pause, speed and a scrubber with the clock, laid over the bottom of the map. */
export function Timeline(props: {
  t: number
  endSec: number
  playing: boolean
  speed: number
  onPlay: () => void
  onPause: () => void
  onSpeed: (s: number) => void
  onSeek: (t: number) => void
}) {
  const { t, endSec, playing, speed } = props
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
        aria-valuetext={formatClock(t)}
        onChange={(e) => props.onSeek(Number(e.target.value))}
      />
      <span className="clock">
        {formatClock(t)} / {formatClock(endSec)}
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
