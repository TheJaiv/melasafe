import { useEffect, useRef, useState } from 'react'
import type { Layout, LayoutElement, Vec2 } from '../shared/types'
import { buildingUnder, entrancesOf, MAX_WIDTH_M, MIN_WIDTH_M, placeName, placesToAsk, setEntranceWidth, setOpenGround } from './entrances'
import { sameShape } from './tileBuildings'
import './entrances.css'

/** The width of one entrance. Typed freely ("0.8", "12"); only a width from 0.5 to 30 m is taken. */
function WidthField({ gate, onWidth }: { gate: LayoutElement; onWidth: (w: number) => void }) {
  const now = String(gate.width ?? '')
  const [text, setText] = useState(now)
  useEffect(() => setText(now), [now])
  return (
    <input
      type="number"
      inputMode="decimal"
      min={MIN_WIDTH_M}
      max={MAX_WIDTH_M}
      step={0.5}
      aria-label={`Width of ${gate.label ?? 'the entrance'} in metres`}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const w = Number(e.target.value)
        if (e.target.value !== '' && w >= MIN_WIDTH_M && w <= MAX_WIDTH_M) onWidth(w)
      }}
      onBlur={() => setText(now)}
    />
  )
}

/** The entrances of one place: the side each is on, its width, and Remove. */
export function EntranceList({ layout, place, onLayout }: { layout: Layout; place: LayoutElement; onLayout: (l: Layout) => void }) {
  return (
    <ul className="entrance-list">
      {entrancesOf(layout, place).map((g) => (
        <li key={g.id}>
          <span>{g.label ?? 'Gate'}</span>
          <label>
            <WidthField gate={g} onWidth={(w) => onLayout(setEntranceWidth(layout, g.id, w))} /> m wide
          </label>
          <button type="button" className="link-button" onClick={() => onLayout({ ...layout, elements: layout.elements.filter((e) => e.id !== g.id) })}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  )
}

/** "Where do people go in?" on Your place (B37), for each place people go. A place drawn on a building takes the building's
 * outline when it is first asked about, with an Undo. `adding` is the place the next tap on the map marks an entrance for. */
export function Entrances({
  layout,
  buildings,
  adding,
  note,
  onAdding,
  onLayout,
}: {
  layout: Layout
  /** The map's buildings, or null when they are switched off or not loaded. */
  buildings: Vec2[][] | null
  adding: string | null
  note: string
  onAdding: (placeId: string | null) => void
  onLayout: (l: Layout) => void
}) {
  const asked = placesToAsk(layout)
  const seen = useRef(new Set<string>())
  /** The shape the user drew, by place, where the building's outline took its place. */
  const [drawn, setDrawn] = useState<Record<string, Vec2[]>>({})
  const first = asked[0]
  useEffect(() => {
    if (!first) return
    if (!seen.current.has(first.id)) {
      seen.current.add(first.id)
      onAdding(first.id)
    }
    const key = `outline ${first.id}`
    if (!buildings || seen.current.has(key)) return
    seen.current.add(key)
    const outline = buildingUnder(first, buildings)
    if (!outline || sameShape(first.points, outline)) return
    setDrawn((d) => ({ ...d, [first.id]: first.points }))
    onLayout({ ...layout, elements: layout.elements.map((e) => (e.id === first.id ? { ...e, points: outline } : e)) })
  }, [first?.id, buildings])

  const places = layout.elements.filter((e) => e.kind === 'target' && e.points.length >= 3)
  if (places.length === 0) return null
  return (
    <>
      {places.map((place) => {
        const gates = entrancesOf(layout, place)
        const ask = asked.some((a) => a.id === place.id)
        if (!ask && !place.open && gates.length === 0) return null // behind walls the user drew, with their own gates
        const name = placeName(place)
        return (
          <div key={place.id} className="editor-box entrances" role={ask ? 'alert' : undefined}>
            {ask ? (
              <p>
                <strong>Where do people go in?</strong> Tap the edge of {name} where the entrance is. The check runs once this is answered.
              </p>
            ) : place.open ? (
              <p>
                <strong>{name}</strong> is open ground: people can walk in from any side.
              </p>
            ) : (
              <p>
                People go into <strong>{name}</strong> only here:
              </p>
            )}
            {gates.length > 0 && !place.open && <EntranceList layout={layout} place={place} onLayout={onLayout} />}
            {adding === place.id && (
              <p className="small" aria-live="polite">
                {note || `Now tap the edge of ${name} on the map.`}
              </p>
            )}
            {drawn[place.id] && (
              <p className="muted small">
                The edge is the outline of the building on the map.{' '}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    onLayout({ ...layout, elements: layout.elements.map((e) => (e.id === place.id ? { ...e, points: drawn[place.id] } : e)) })
                    setDrawn(({ [place.id]: _gone, ...rest }) => rest)
                  }}
                >
                  Undo, use the shape I drew
                </button>
              </p>
            )}
            <div className="row">
              {place.open ? (
                <button type="button" className="btn" onClick={() => onLayout(setOpenGround(layout, place.id, false))}>
                  It has an entrance
                </button>
              ) : (
                <>
                  <button type="button" className={ask ? 'btn btn-main' : 'btn'} aria-pressed={adding === place.id} onClick={() => onAdding(adding === place.id ? null : place.id)}>
                    {adding === place.id ? 'Stop marking' : gates.length ? 'Add another entrance' : 'Mark the entrance on the map'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      onAdding(null)
                      onLayout(setOpenGround(layout, place.id, true))
                    }}
                  >
                    It is open ground: people can walk in from any side
                  </button>
                </>
              )}
            </div>
          </div>
        )
      })}
    </>
  )
}
