import { useCallback, useRef, useState } from 'react'
import { CHECK_HREF, EXAMPLE_HREF, PLAN_HREF } from '../flow'
import type { Copy } from './copy'
import type { Lang } from './lang'
import RUN from './hero.json'
import { clockText, count, SimVideo, useWantsPlay } from './SimVideo'

/** The first screen: the run playing behind the headline, with the clock and the count it is at. */
export function Hero({ t, lang }: { t: Copy; lang: Lang }) {
  const video = useRef<HTMLVideoElement>(null)
  const [wanted, setWanted] = useWantsPlay()
  const [row, setRow] = useState(RUN.people.length - 1)
  const blocked = useCallback(() => setWanted(false), [setWanted])

  return (
    <section className="ld-hero">
      <div className="ld-hero-text">
        <h1>{t.title}</h1>
        <p className="ld-intro">{t.intro}</p>
        <div className="ld-cta">
          <a className="ld-primary" href={CHECK_HREF}>
            {t.start} <span aria-hidden="true">→</span>
          </a>
          <a className="ld-quiet" href={PLAN_HREF}>
            {t.planner}
          </a>
        </div>
        <p className="ld-note">
          {t.startNote} <a href={EXAMPLE_HREF}>{t.example}</a>
          {t.englishOnly && <span> {t.englishOnly}</span>}
        </p>
        <p className="ld-trust">
          {t.trust} <a href="/validation">{t.accuracy}</a>
        </p>
      </div>

      <div className="ld-hero-sim">
        <SimVideo name="hero" recording={RUN} video={video} label={t.heroAlt} wanted={wanted} onBlocked={blocked} onRow={setRow} />
        <div className="ld-hud">
          <p className="ld-hud-time">{clockText(RUN.minute[row], lang === 'hi')}</p>
          <p className="ld-hud-count">
            <strong>{count(RUN.people[row])}</strong> {t.onGround}
          </p>
          <p className="ld-hud-crush">
            <span className="ld-swatch" />
            <strong>{count(RUN.crush[row])}</strong> {t.atCrush}
          </p>
          <p className="ld-hud-caption">{t.heroCaption}</p>
          <button type="button" className="ld-button" onClick={() => setWanted(!wanted)}>
            {wanted ? t.pause : t.play}
          </button>
        </div>
      </div>
    </section>
  )
}
