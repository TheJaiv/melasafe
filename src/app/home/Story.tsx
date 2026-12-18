import { type CSSProperties, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { densityBand } from '../scenario'
import type { Copy } from './copy'

/** Wide and tall enough to hold the list and a preview on one screen. */
const ONE_SCREEN = '(min-width: 900px) and (min-height: 600px)'

function useOneScreen() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(ONE_SCREEN)
      query.addEventListener('change', changed)
      return () => query.removeEventListener('change', changed)
    },
    () => window.matchMedia(ONE_SCREEN).matches,
  )
}

export function Key({ bands }: { bands: string[] }) {
  return (
    <ul className="ld-key">
      {[0, 3, 5, 7].map((density, i) => (
        <li key={density}>
          <span className="ld-swatch" style={{ background: densityBand(density).color }} />
          {bands[i]}
        </li>
      ))}
    </ul>
  )
}

const after = (turn: number) => ({ '--in': turn }) as CSSProperties

/** One part of a preview that arrives in its turn. */
function In({ at, className = '', children }: { at: number; className?: string; children: ReactNode }) {
  return (
    <div className={`ld-in ${className}`} style={after(at)}>
      {children}
    </div>
  )
}

interface Step {
  title: string
  text: string
  show: ReactNode
}

const ARROW = { straight: ['0 0 120 240', '60,0 120,90 80,90 80,240 40,240 40,90 0,90'], right: ['0 0 240 120', '240,60 150,0 150,40 0,40 0,80 150,80 150,120'] }

/** A banner as it prints: the arrow, the words, and where it goes. */
function Banner({ at, arrow, t, foot }: { at: number; arrow: keyof typeof ARROW; t: Copy; foot: string }) {
  return (
    <In at={at} className="ld-paper ld-banner">
      <svg viewBox={ARROW[arrow][0]} className={`ld-arrow-${arrow}`} role="img" aria-label={t.arrows[arrow]}>
        <polygon points={ARROW[arrow][1]} />
      </svg>
      <p className="ld-banner-words">{t.bannerWords}</p>
      {t.bannerSecond && <p className="ld-banner-second">{t.bannerSecond}</p>}
      <p className="ld-banner-foot">{foot}</p>
    </In>
  )
}

function steps(t: Copy): Step[] {
  return [
    {
      title: t.verdictTitle,
      text: t.verdictText,
      show: (
        <div className="ld-board">
          <In at={0}>
            <p className="ld-verdict">{t.verdict}</p>
          </In>
          <In at={1} className="ld-figures">
            <p>
              <strong>{t.claimed}</strong>
              <span>{t.claimedLabel}</span>
            </p>
            <p>
              <strong>{t.holds}</strong>
              <span>{t.holdsLabel}</span>
            </p>
          </In>
          <In at={2}>
            <p className="ld-crush">{t.crush}</p>
          </In>
          <In at={3} className="ld-pair">
            <figure>
              <img src="/home/pushkar-claimed.svg" alt={t.pictureClaimedAlt} width={460} height={400} />
              <figcaption>{t.pictureClaimed}</figcaption>
            </figure>
            <figure>
              <img src="/home/pushkar-safe.svg" alt={t.pictureSafeAlt} width={460} height={400} />
              <figcaption>{t.pictureSafe}</figcaption>
            </figure>
          </In>
          <In at={4}>
            <Key bands={t.bands} />
          </In>
        </div>
      ),
    },
    {
      title: t.actionsTitle,
      text: t.actionsText,
      show: (
        <div className="ld-board">
          <ol className="ld-actions">
            {t.actions.map((action, i) => (
              <li className="ld-in" style={after(i * 2)} key={action}>
                {action}
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      title: t.bannerTitle,
      text: t.bannerText,
      show: (
        <div className="ld-banners">
          <Banner at={0} arrow="straight" t={t} foot={t.bannerFoot} />
          <Banner at={2} arrow="right" t={t} foot={t.bannerFoot2} />
        </div>
      ),
    },
    {
      title: t.cardTitle,
      text: t.cardText,
      show: (
        <In at={0} className="ld-paper ld-card">
          <p className="ld-card-id">
            V1 <span>{t.card.people}</span>
          </p>
          <p>
            <strong>{t.card.placeLabel}</strong> {t.card.place}
          </p>
          <p>
            <strong>{t.card.dutyLabel}</strong> {t.card.duty}
          </p>
          <p>
            <strong>{t.card.timeLabel}</strong> {t.card.time}
          </p>
          <div className="ld-card-stop">
            <p>{t.card.stop}</p>
            {t.card.tallies.map((line, i) => (
              <p className="ld-tally ld-in" style={after(i + 2)} key={line}>
                {line} <span />
              </p>
            ))}
          </div>
        </In>
      ),
    },
    {
      title: t.messageTitle,
      text: t.messageNote,
      show: (
        <div className="ld-message">
          {t.message.map((line, i) => (
            <In at={i} key={line}>
              <p>{line}</p>
            </In>
          ))}
        </div>
      ),
    },
  ]
}

/**
 * What a check gives back, from the Pushkar example. On a wide screen the section holds still for one screen while the
 * scroll walks down its list, and the preview beside it changes; elsewhere each preview follows its words.
 */
export function Story({ t }: { t: Copy }) {
  const all = steps(t)
  const total = all.length
  const pinned = useOneScreen()
  const track = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)

  useEffect(() => {
    const el = track.current
    if (!pinned || !el) return
    let waiting = 0
    const update = () => {
      waiting = 0
      const room = el.offsetHeight - window.innerHeight
      const place = Math.min(0.999, Math.max(0, -el.getBoundingClientRect().top / room)) * total
      setAt(Math.floor(place))
      el.style.setProperty('--part', String(place % 1))
    }
    const moved = () => {
      waiting ||= requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', moved, { passive: true })
    window.addEventListener('resize', moved)
    return () => {
      cancelAnimationFrame(waiting)
      window.removeEventListener('scroll', moved)
      window.removeEventListener('resize', moved)
    }
  }, [pinned, total])

  /** To a little way into a step, so the list and the preview both show it. */
  const go = (i: number) => {
    const el = track.current
    if (!el) return
    const room = el.offsetHeight - window.innerHeight
    const top = window.scrollY + el.getBoundingClientRect().top + (room * (i + 0.2)) / total
    window.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  const head = (
    <>
      <h2>{t.storyTitle}</h2>
      <p className="ld-lead">{t.storyIntro}</p>
    </>
  )
  const more: [string, string[]][] = [
    [t.siteTitle, t.site],
    [t.paperTitle, t.paper],
    [t.saferTitle, t.safer],
  ]

  return (
    <section className="ld-story">
      {pinned ? (
        <div className="ld-track" ref={track} style={{ '--steps': total } as CSSProperties}>
          <div className="ld-screen">
            <div className="ld-list">
              {head}
              <ol>
                {all.map((step, i) => (
                  <li key={i} className={at === i ? 'ld-tab ld-tab-on' : i < at ? 'ld-tab ld-tab-done' : 'ld-tab'}>
                    <button type="button" aria-current={at === i ? 'step' : undefined} onClick={() => go(i)}>
                      {step.title}
                    </button>
                    {at === i && <p>{step.text}</p>}
                    <span className="ld-progress" aria-hidden="true" />
                  </li>
                ))}
              </ol>
            </div>
            <div className="ld-stage">
              {all.map((step, i) => (
                <div key={i} className={at === i ? 'ld-scene ld-scene-on' : 'ld-scene'} inert={at !== i}>
                  {step.show}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="ld-stacked">
          {head}
          {all.map((step, i) => (
            <article key={i}>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              <div className="ld-stage">{step.show}</div>
            </article>
          ))}
        </div>
      )}

      <div className="ld-section">
        <h3>{t.moreTitle}</h3>
        <div className="ld-more">
          {more.map(([title, lines]) => (
            <details key={title} name="ld-more">
              <summary>{title}</summary>
              {lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
