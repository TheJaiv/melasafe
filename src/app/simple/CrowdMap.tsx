import { useMemo } from 'react'
import type { Layout, SimResult, Vec2 } from '../../shared/types'
import { isMapBuilding } from '../tileBuildings'
import { CELL_M, crowdCells, focusBox, placeLabels, scaleBar, shade } from './crowd'

/** A still picture of where the crowd packed, drawn like the back-test maps: nothing to open or play. */
export function CrowdMap({ layout, result, noBuildings }: { layout: Layout; result: SimResult; noBuildings: boolean }) {
  const cells = useMemo(() => crowdCells(result.frames, layout.walkArea), [result, layout])
  const box = focusBox(layout, cells)
  const span = box.max.x - box.min.x
  const u = span / 100 // one hundredth of the picture: text and lines keep their size on screen
  const at = (p: Vec2) => `${p.x},${-p.y}` // metres have north up, SVG has y down
  const path = (points: Vec2[]) => points.map(at).join(' ')
  const longest = Math.max(0, ...cells.map((c) => c.danger))
  const bar = scaleBar(span)
  const shown = layout.elements.filter((e) => !e.id.startsWith('mask-') || isMapBuilding(e))
  const size = 3.8 * u
  // The event spot's name first: it is the one that matters when two would collide.
  const names = placeLabels(
    ['target', 'gate', 'spawn'].flatMap((kind) =>
      shown.filter((e) => e.kind === kind && (e.label || kind === 'target')).map((e) => ({ p: e.points[0], text: e.label ?? 'Event spot' })),
    ),
    box,
    size,
  )

  return (
    <figure className="crowd-map">
      <svg
        viewBox={`${box.min.x} ${-box.max.y} ${span} ${span}`}
        role="img"
        aria-label={longest ? 'Map of where the crowd reached crush density' : 'Map of where the crowd gathered; nowhere reached crush density'}
      >
        <g fill="none" stroke="#e6e6e0" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
          {layout.roads.segments.map((s) => (
            <polyline key={s.id} points={path(s.points)} />
          ))}
        </g>
        {shown.map((e) =>
          e.kind === 'stall' || e.kind === 'parking' ? (
            <polygon key={e.id} points={path(e.points)} fill={isMapBuilding(e) ? '#d6d6ce' : '#eeeee9'} stroke="#c9c9c2" strokeWidth={0.4 * u} />
          ) : e.kind === 'wall' || e.kind === 'barrier' ? (
            <polyline key={e.id} points={path(e.points)} fill="none" stroke="#8a8a82" strokeWidth={0.6 * u} />
          ) : null,
        )}
        {cells.map((c) => (
          <rect
            key={`${c.x},${c.y}`}
            x={c.x}
            y={-c.y - CELL_M}
            width={CELL_M}
            height={CELL_M}
            fill={c.danger ? '#d0021b' : c.busy ? '#e8a400' : '#8a8a82'}
            fillOpacity={c.danger ? shade(c.danger, longest) : c.busy ? 0.45 : 0.14}
          />
        ))}
        {shown.map((e) =>
          e.kind === 'target' ? (
            <polygon key={e.id} points={path(e.points)} fill="none" stroke="#1a1a1a" strokeWidth={0.6 * u} />
          ) : e.kind === 'spawn' || e.kind === 'gate' ? (
            <circle key={e.id} cx={e.points[0].x} cy={-e.points[0].y} r={1.1 * u} fill="#fff" stroke="#1a1a1a" strokeWidth={0.5 * u} />
          ) : null,
        )}
        {names.map((n) => (
          <text key={`${n.text},${n.p.x},${n.p.y}`} x={n.p.x + (n.left ? -2 : 2) * u} y={-n.p.y + u} textAnchor={n.left ? 'end' : 'start'} fontSize={size} className="crowd-label">
            {n.text}
          </text>
        ))}
        <g>
          <line x1={box.min.x + 4 * u} x2={box.min.x + 4 * u + bar} y1={-box.min.y - 4 * u} y2={-box.min.y - 4 * u} stroke="#1a1a1a" strokeWidth={0.7 * u} />
          <text x={box.min.x + 4 * u} y={-box.min.y - 6 * u} fontSize={size} className="crowd-label">
            {bar} m
          </text>
        </g>
      </svg>
      <figcaption className="small">
        {longest ? (
          <>
            <span className="crowd-key crowd-key-danger" /> Crush density, 5 people per m² or more; darker lasts longer.{' '}
          </>
        ) : (
          <>Nowhere reached crush density (5 people per m²) in this check. </>
        )}
        {cells.some((c) => c.busy && !c.danger) && (
          <>
            <span className="crowd-key crowd-key-busy" /> Crowded, 3 to 5 per m².{' '}
          </>
        )}
        <span className="crowd-key crowd-key-walked" /> Where people walked.
        {shown.some(isMapBuilding) && <> Darker blocks are buildings from the map; people go round them.</>}
        {noBuildings && <strong> The buildings could not be loaded, so the walk may cross them.</strong>}
      </figcaption>
    </figure>
  )
}
