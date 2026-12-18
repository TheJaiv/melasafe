import { type RefObject, useEffect, useState, useSyncExternalStore } from 'react'

/** A recorded video under public/home: its size, and which recorded moment each of its pictures shows. */
export interface Recording {
  fps: number
  width: number
  height: number
  order: number[]
}

const themeChanged = (changed: () => void) => {
  const watch = new MutationObserver(changed)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => watch.disconnect()
}
const isDark = () => document.documentElement.classList.contains('look-dark')

/** Minutes after midnight as "5:13 PM" or "शाम 5:13". */
export function clockText(minute: number, hindi: boolean): string {
  const hour = Math.floor(minute / 60) % 24
  const time = `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')}`
  if (hindi) return `${hour < 12 ? 'सुबह' : hour < 17 ? 'दोपहर' : 'शाम'} ${time}`
  return `${time} ${hour < 12 ? 'AM' : 'PM'}`
}

export const count = (n: number) => n.toLocaleString('en-IN')

/** Plays unless someone asks for less motion. */
export function useWantsPlay() {
  return useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

/**
 * A silent loop of the run. The poster (the moment with the most street at crush density) shows at once; the video loads
 * only once the page has loaded and it is on screen. `onRow` says which recorded moment is showing, for the words the
 * page draws over it.
 */
export function SimVideo({
  name,
  recording,
  video,
  label,
  wanted,
  onBlocked,
  onRow,
}: {
  /** The file name, without the theme: "hero" or "full". */
  name: string
  recording: Recording
  video: RefObject<HTMLVideoElement | null>
  label: string
  wanted: boolean
  onBlocked: () => void
  onRow: (row: number) => void
}) {
  const dark = useSyncExternalStore(themeChanged, isDark)
  const file = `/home/sim-${name}-${dark ? 'dark' : 'light'}`
  const [pageLoaded, setPageLoaded] = useState(document.readyState === 'complete')
  const [onScreen, setOnScreen] = useState(false)
  const { width, height, order, fps } = recording

  useEffect(() => {
    const loaded = () => setPageLoaded(true)
    // The page may have finished loading between the first render and now: then there is no 'load' left to wait for.
    if (document.readyState === 'complete') loaded()
    else window.addEventListener('load', loaded)
    const seen = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '100px' })
    if (video.current) seen.observe(video.current)
    return () => {
      window.removeEventListener('load', loaded)
      seen.disconnect()
    }
  }, [video])

  useEffect(() => {
    const el = video.current
    if (!el || !pageLoaded || !onScreen) return el?.pause()
    if (el.getAttribute('src') !== `${file}.mp4`) {
      const at = el.currentTime // a change of theme carries on where the other one was
      el.src = `${file}.mp4`
      if (at) el.addEventListener('loadedmetadata', () => (el.currentTime = at), { once: true })
    }
    if (!wanted) return el.pause()
    // A phone saving power may refuse to start it by itself: then the button says Play.
    el.play().catch((e: DOMException) => e.name === 'NotAllowedError' && onBlocked())
  }, [video, file, pageLoaded, onScreen, wanted, onBlocked])

  useEffect(() => {
    const el = video.current
    if (!el) return
    const report = () => onRow(order[Math.min(order.length - 1, Math.floor(el.currentTime * fps + 0.001))])
    let next = 0
    const tick = () => {
      report()
      next = el.requestVideoFrameCallback(tick)
    }
    if ('requestVideoFrameCallback' in el) next = el.requestVideoFrameCallback(tick)
    const events = ['timeupdate', 'seeked'] as const
    events.forEach((name) => el.addEventListener(name, report))
    return () => {
      if (next) el.cancelVideoFrameCallback(next)
      events.forEach((name) => el.removeEventListener(name, report))
    }
  }, [video, order, fps, onRow])

  return <video ref={video} poster={`${file}.jpg`} width={width} height={height} muted loop playsInline preload="none" aria-label={label} />
}
