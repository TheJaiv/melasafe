import { useCallback, useRef, useState } from 'react'
import type { Copy } from './copy'
import type { Lang } from './lang'
import RUN from './full.json'
import { clockText, count, SimVideo, useWantsPlay } from './SimVideo'
import { Key } from './Story'

const LAST = RUN.outside.length - 1
const [START_H, START_M] = RUN.startClock.split(':').map(Number)
const minuteAt = (row: number) => START_H * 60 + START_M + Math.floor((row * RUN.stepSec) / 60)
/** Gates east of the stadium have their names to the left, so they stay inside the picture. */
const EAST = new Set(['G18'])

/** The whole run: the full frontage, with the clock, the count, the named gates and a slider to move through the day. */
export function Finale({ t, lang }: { t: Copy; lang: Lang }) {
  const video = useRef<HTMLVideoElement>(null)
  const [wanted, setWanted] = useWantsPlay()
  const [row, setRow] = useState(RUN.worst)
  const blocked = useCallback(() => setWanted(false), [setWanted])

  const move = (to: number) => {
    setWanted(false)
    setRow(to)
    // In the full cut the first pictures are the recorded moments in order, so a moment is also a time in the video.
    if (video.current) video.current.currentTime = to / RUN.fps
  }

  return (
    <section className="ld-section ld-finale">
      <div className="ld-finale-say">
        <h2>{t.finaleTitle}</h2>
        <p className="ld-lead">{t.finaleText}</p>
        <div className="ld-readout">
          <p className="ld-clock">{clockText(minuteAt(row), lang === 'hi')}</p>
          <p className="ld-count">
            <strong>{count(RUN.outside[row])}</strong> {t.outside}
          </p>
          <p className="ld-full">{row * RUN.stepSec >= RUN.fullAtSec ? t.full : ' '}</p>
        </div>
        <div className="ld-scrub">
          <button type="button" className="ld-button" onClick={() => setWanted(!wanted)}>
            {wanted ? t.pause : t.play}
          </button>
          <input type="range" min={0} max={LAST} value={row} aria-label={t.time} aria-valuetext={clockText(minuteAt(row), lang === 'hi')} onChange={(e) => move(Number(e.target.value))} />
        </div>
        <p className="ld-key-title">{t.keyTitle}</p>
        <Key bands={t.bands} />
        <p className="ld-small">
          {t.deaths} <a href="/validation">{t.howRun}</a>
        </p>
      </div>

      <div className="ld-finale-map">
        <SimVideo name="full" recording={RUN} video={video} label={t.finaleAlt} wanted={wanted} onBlocked={blocked} onRow={setRow} />
        {(Object.keys(RUN.gates) as (keyof typeof RUN.gates)[]).map((id) => {
          const [x, y] = RUN.gates[id]
          const [name, deaths] = t.gates[id]
          return (
            <p key={id} className={EAST.has(id) ? 'ld-gate ld-gate-east' : 'ld-gate'} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
              <span>
                <strong>{name}</strong>
                {deaths && <em>{deaths}</em>}
              </span>
            </p>
          )
        })}
        <p className="ld-osm">© OpenStreetMap contributors</p>
      </div>
    </section>
  )
}
