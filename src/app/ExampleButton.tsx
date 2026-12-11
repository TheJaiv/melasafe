import { useState } from 'react'
import type { Layout } from '../shared/types'
import { exampleWithRoads, fetchExampleRoads } from './exampleVenue'

/** One click: load the example temple and its evening rush, then run it. For the demo and for judges. */
export function ExampleButton({ onLoad }: { onLoad: (layout: Layout) => void }) {
  const [loading, setLoading] = useState(false)
  return (
    <div className="example">
      <button
        type="button"
        className="btn btn-main"
        disabled={loading}
        onClick={async () => {
          setLoading(true)
          const roads = await fetchExampleRoads()
          setLoading(false)
          onLoad(exampleWithRoads(roads))
        }}
      >
        {loading ? 'Opening the demo' : 'Open the temple demo'}
      </button>
      <p className="muted small">A ready-made temple with an evening aarti rush. Replaces what is drawn now.</p>
    </div>
  )
}
