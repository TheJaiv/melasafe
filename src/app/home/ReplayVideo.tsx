import { useEffect, useRef, useState } from 'react'

const FILE = '/backtests/chinnaswamy-3-lakh'

/**
 * The 3 lakh Chinnaswamy run as a short silent video (C19), on the front page and on /validation: a browser cannot run that many
 * people. scripts/backtest-chinnaswamy/make_video.py makes it from the run. The poster shows at once, and the video loads only
 * once the page has loaded and the picture is on screen. It plays by itself, except for people who ask for less motion.
 */
export function ReplayVideo({ link = false }: { link?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [wanted, setWanted] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [pageLoaded, setPageLoaded] = useState(document.readyState === 'complete')
  const [onScreen, setOnScreen] = useState(false)
  const play = wanted && pageLoaded && onScreen

  useEffect(() => {
    const loaded = () => setPageLoaded(true)
    // The page may have finished loading between the first render and now: then there is no 'load' left to wait for.
    if (document.readyState === 'complete') loaded()
    else window.addEventListener('load', loaded)
    const seen = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting))
    if (ref.current) seen.observe(ref.current)
    return () => {
      window.removeEventListener('load', loaded)
      seen.disconnect()
    }
  }, [])

  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (!play) return video.pause()
    if (!video.src) video.src = `${FILE}.mp4`
    // A phone saving power may refuse to start it by itself: then the button says Play.
    video.play().catch((e: DOMException) => e.name === 'NotAllowedError' && setWanted(false))
  }, [play])

  return (
    <figure className="replay">
      <video
        ref={ref}
        poster={`${FILE}.jpg`}
        width={1290}
        height={1310}
        muted
        loop
        playsInline
        preload="none"
        aria-label="Map of the streets around Chinnaswamy Stadium from 2 PM to 5:30 PM, as simulated with 3 lakh people: Queen's Road, Link Road and the roads at their ends fill up and turn red and dark red, and stay that way after the stadium is full."
      />
      <figcaption className="small">
        <button type="button" className="btn" onClick={() => setWanted(!wanted)}>
          {wanted ? 'Pause' : 'Play'}
        </button>
        <p>
          <strong>Simulation, not footage.</strong> 3 lakh people around Chinnaswamy Stadium, Bengaluru, 4 June 2025, with three gates open. Which
          three is our assumption.{link && (
            <>
              {' '}
              <a href="/validation">How we ran it</a>
            </>
          )}
        </p>
      </figcaption>
    </figure>
  )
}
