// C26: shows a link at once and swaps in its short form (shortLink.ts) when that is ready, so no screen ever waits on the store.
import { useEffect, useReducer } from 'react'
import { knownShort, shortenLink } from './shortLink'

/** Typing in a field changes the link on every key; the short one is asked for when it has been still for this long. */
const STILL_MS = 1200

export function useShortLink(link: string | null): string | null {
  const [, again] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!link || knownShort(link)) return
    let live = true
    const timer = setTimeout(() => void shortenLink(link).then(() => live && again()), STILL_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [link])
  return link ? (knownShort(link) ?? link) : null
}
