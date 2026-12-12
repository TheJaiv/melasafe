import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Fades a block in the first time it scrolls into view. */
export function Reveal({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (shown || !ref.current) return
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setShown(true)
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    seen.observe(ref.current)
    return () => seen.disconnect()
  }, [shown])
  return (
    <section ref={ref} className={`${className} reveal${shown ? ' reveal-in' : ''}`}>
      {children}
    </section>
  )
}
