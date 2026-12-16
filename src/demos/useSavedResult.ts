import { useEffect, useMemo, useState } from 'react'
import type { Layout, Scenario } from '../shared/types'
import { parseSaved, type SavedResult } from './savedResult'
import { pickKey } from './trainedPicks'

/** The saved result of a demo (B46), while the layout and the event are still the demo's own; null for anything else, or if the
 * file does not load: then the page works as it does for any plan. */
export function useSavedResult(demoId: string | null, layout: Layout, scenario: Scenario): SavedResult | null {
  const [file, setFile] = useState<{ id: string; saved: SavedResult } | null>(null)
  useEffect(() => {
    if (!demoId) return
    const ctrl = new AbortController()
    fetch(`/demo-results/${demoId}.json`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((data: unknown) => {
        const saved = parseSaved(data)
        if (saved) setFile({ id: demoId, saved })
      })
      .catch(() => {}) // not saved, or offline: the live run is the only one
    return () => ctrl.abort()
  }, [demoId])
  const saved = file && file.id === demoId ? file.saved : null
  return useMemo(() => (saved && saved.key === pickKey(layout, scenario) ? saved : null), [saved, layout, scenario])
}
