import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { densityBand } from '../scenario'
import type { Copy } from './copy'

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
 * What a check gives back, from the Pushkar example. The page scrolls as any page does: the previews go by one under
 * another, and on a wide screen the list beside them stays put and marks how far down you are.
 */
export function Story({ t }: { t: Copy }) {
  const all = steps(t)
  const titles = [...all.map((step) => step.title), t.moreTitle]
  const tour = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  // The previews that have been on screen: their lines arrive once and then stay.
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set())

  useEffect(() => {
    const el = tour.current
    if (!el) return
    const parts = [...el.querySelectorAll('[data-step]')]
    const arrive = new IntersectionObserver(
      (entries) => {
        const here = entries.filter((e) => e.isIntersecting).map((e) => parts.indexOf(e.target))
        if (here.length) setSeen((old) => new Set([...old, ...here]))
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    parts.forEach((part) => arrive.observe(part))

    let waiting = 0
    const update = () => {
      waiting = 0
      const middle = window.innerHeight * 0.55
      const now = Math.max(0, parts.findLastIndex((part) => part.getBoundingClientRect().top < middle))
      setAt(now)
      // The line down the list: a whole item for each part passed, and the share of this one that is above the mark.
      const box = parts[now].getBoundingClientRect()
      const within = Math.min(1, Math.max(0, (middle - box.top) / box.height))
      el.style.setProperty('--done', String((now + within) / parts.length))
    }
    const moved = () => {
      waiting ||= requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', moved, { passive: true })
    window.addEventListener('resize', moved)
    return () => {
      arrive.disconnect()
      cancelAnimationFrame(waiting)
      window.removeEventListener('scroll', moved)
      window.removeEventListener('resize', moved)
    }
  }, [])

  const more: [string, string[]][] = [
    [t.siteTitle, t.site],
    [t.paperTitle, t.paper],
    [t.saferTitle, t.safer],
  ]

  return (
    <section className="ld-tour" ref={tour}>
      <div className="ld-rail">
        <h2>{t.storyTitle}</h2>
        <p className="ld-lead">{t.storyIntro}</p>
        <ol>
          {titles.map((title, i) => (
            <li key={title}>
              <a href={`#tour-${i + 1}`} aria-current={at === i ? 'location' : undefined}>
                {title}
              </a>
            </li>
          ))}
        </ol>
      </div>

      <div className="ld-frames">
        {all.map((step, i) => (
          <article key={step.title} id={`tour-${i + 1}`} data-step className={seen.has(i) ? 'ld-frame ld-seen' : 'ld-frame'}>
            <h3>{step.title}</h3>
            <p className="ld-frame-text">{step.text}</p>
            <div className="ld-stage">{step.show}</div>
          </article>
        ))}
        <article id={`tour-${all.length + 1}`} data-step className="ld-frame">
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
        </article>
      </div>
    </section>
  )
}
