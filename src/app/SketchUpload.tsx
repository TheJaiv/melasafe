import { useRef, useState } from 'react'
import type { LayoutElement } from '../shared/types'
import { photoToDataUrl, SKETCH_URL, sketchElements } from './sketch'

type State =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'ready'; elements: LayoutElement[] }
  | { kind: 'error'; message: string }

/** Photograph a paper plan; /api/sketch turns it into shapes the organiser then checks in the editor. */
export function SketchUpload({ shapeCount, onLoad }: { shapeCount: number; onLoad: (elements: LayoutElement[]) => void }) {
  const [widthM, setWidthM] = useState(100)
  const [state, setState] = useState<State>({ kind: 'idle' })
  const [note, setNote] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function read(file: File) {
    setNote(null)
    setState({ kind: 'reading' })
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 60_000)
    try {
      const image = await photoToDataUrl(file)
      const res = await fetch(SKETCH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, widthM }),
        signal: ctrl.signal,
      })
      const data: unknown = await res.json().catch(() => null)
      if (!res.ok) {
        const msg = (data as { error?: string } | null)?.error
        throw new Error(msg || `The photo reader answered ${res.status}.`)
      }
      const elements = sketchElements(data)
      if (!elements.length) throw new Error('No gates, walls or stalls were found. Try a clearer photo, or draw the plan by hand.')
      setState({ kind: 'ready', elements })
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError'
      setState({
        kind: 'error',
        message: aborted ? 'Reading the photo took too long. Try again, or draw the plan by hand.' : e instanceof Error ? e.message : String(e),
      })
    } finally {
      clearTimeout(timer)
    }
  }

  return (
    <details className="sketch">
      <summary>Start from a photo of a paper plan</summary>
      <p className="muted small">Draw gates, walls and stalls on paper, take a photo, and we turn it into shapes you can then fix here.</p>
      <label className="field">
        Width of the drawn area (m)
        <input type="number" min={10} max={2000} step={10} value={widthM} onChange={(e) => setWidthM(Math.max(10, Number(e.target.value) || 10))} />
      </label>
      <div className="row">
        <button type="button" className="btn" disabled={state.kind === 'reading'} onClick={() => fileInput.current?.click()}>
          {state.kind === 'reading' ? 'Reading the photo' : 'Take or choose a photo'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void read(f)
          }}
        />
      </div>
      {state.kind === 'reading' && <p className="muted small">This takes 5 to 10 seconds.</p>}
      {state.kind === 'error' && <p className="small">{state.message}</p>}
      {state.kind === 'ready' && (
        <div className="editor-box">
          <p className="small">
            Found {summarize(state.elements)}.{shapeCount > 0 && ` This replaces the ${shapeCount} shapes drawn now.`}
          </p>
          <div className="row">
            <button
              type="button"
              className="btn btn-main"
              onClick={() => {
                onLoad(state.elements)
                setState({ kind: 'idle' })
                setNote('Loaded. Photos give rough sizes: check each gate width before you run.')
              }}
            >
              Use these shapes
            </button>
            <button type="button" className="btn" onClick={() => setState({ kind: 'idle' })}>
              Discard
            </button>
          </div>
        </div>
      )}
      {note && <p className="small">{note}</p>}
    </details>
  )
}

function summarize(elements: LayoutElement[]): string {
  const counts = new Map<string, number>()
  for (const e of elements) counts.set(e.kind, (counts.get(e.kind) ?? 0) + 1)
  return [...counts].map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`).join(', ')
}
