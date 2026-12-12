import { useMemo } from 'react'
import { checkDrawing } from '../sim/drawingCheck'
import type { Layout } from '../shared/types'

/** Mistakes in the drawing that would make the plan wrong without saying so. Shows nothing when there are none. */
export function DrawingWarnings({ layout }: { layout: Layout }) {
  const warnings = useMemo(() => checkDrawing(layout), [layout])
  if (warnings.length === 0) return null
  return (
    <div className="verdict verdict-small" role="status">
      <p>
        <strong>Check your drawing.</strong> Results may be wrong until this is fixed.
      </p>
      <ul>
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  )
}
