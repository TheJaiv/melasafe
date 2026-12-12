import { Marker } from 'maplibre-gl'
import { useEffect, useMemo } from 'react'
import { toLatLng } from '../shared/geo'
import type { Layout } from '../shared/types'
import { GATE_STYLE } from './editor/editorModel'
import { gateRoles, shortLabel, spawnTags } from './legend'
import { useMap } from './MapView'
import { roadLoadColor } from './playback'
import { BAND_LEGEND } from './scoreLines'

function Swatch({ kind, color }: { kind: 'dot' | 'line' | 'dashed' | 'area' | 'square' | 'ring'; color: string }) {
  return <span className={`key-swatch key-${kind}`} style={{ color }} aria-hidden="true" />
}

/** Map key: what each colour and shape means, and where people come from. `running` adds people, cars and road traffic. */
export function MapLegend({ layout, running, plan = false }: { layout: Layout; running: boolean; plan?: boolean }) {
  const spawns = spawnTags(layout)
  const roles = gateRoles(layout)
  const targets = layout.elements.filter((e) => e.kind === 'target')
  const has = (kind: string) => layout.elements.some((e) => e.kind === kind)
  const mixedGates = roles.entry + roles.exit > 0
  const startOpen = typeof window === 'undefined' || window.innerWidth > 720

  return (
    <details className="map-key" open={startOpen && running}>
      <summary>Map key</summary>
      <ul>
        {!mixedGates && roles.both > 0 && (
          <li>
            <Swatch kind="line" color={GATE_STYLE.both.color} /> Blue line: gate, the way in and the way out
          </li>
        )}
        {mixedGates &&
          (['entry', 'exit', 'both'] as const)
            .filter((r) => roles[r] > 0)
            .map((r) => (
              <li key={r}>
                <Swatch kind={GATE_STYLE[r].dashed ? 'dashed' : 'line'} color={GATE_STYLE[r].color} /> {GATE_STYLE[r].label} ({roles[r]}):{' '}
                {GATE_STYLE[r].meaning.toLowerCase()}
              </li>
            ))}
        {spawns.length > 0 && (
          <li>
            <Swatch kind="ring" color="#1a1a1a" /> Black dots, where people come from: {spawns.map((s) => s.label).join(', ')}
          </li>
        )}
        {targets.length > 0 && (
          <li>
            <Swatch kind="area" color="#ffffff" /> Where they are going: {targets.map((t) => shortLabel(t.label || 'target')).join(', ')}
          </li>
        )}
        {has('wall') && (
          <li>
            <Swatch kind="line" color="#1a1a1a" /> Wall (people cannot pass)
          </li>
        )}
        {has('parking') && (
          <li>
            <Swatch kind="area" color="#b9b9b0" /> Parking
          </li>
        )}
        {has('dropoff') && (
          <li>
            <Swatch kind="dot" color="#55554f" /> Car drop-off
          </li>
        )}
        <li>
          <Swatch kind="dashed" color="#1a1a1a" /> Area that is simulated
        </li>
      </ul>
      {plan && (
        <>
          <p className="key-head">Event plan</p>
          <ul>
            <li>
              <span className="plan-pin pin-parking key-pin">P1</span> parking lot, filled in this order
            </li>
            <li>
              <span className="plan-pin pin-sign key-pin">↑S1</span> banner; the arrow points the way to go
            </li>
            <li>
              <span className="plan-pin pin-barricade key-pin">B1</span> barricade (thick dashed line)
            </li>
            <li>
              <span className="plan-pin pin-post key-pin">
                V1<small>×2</small>
              </span>{' '}
              volunteer post and how many people stand there
            </li>
          </ul>
        </>
      )}
      {running && (
        <>
          <p className="key-head">People, by how packed they are (per m²)</p>
          <ul className="key-row">
            {BAND_LEGEND.map((b) => (
              <li key={b.band.key}>
                <Swatch kind="dot" color={b.band.color} /> {b.range}
              </li>
            ))}
          </ul>
          <p className="key-head">Roads</p>
          <ul className="key-row">
            <li>
              <Swatch kind="line" color={roadLoadColor(0)} /> free
            </li>
            <li>
              <Swatch kind="line" color={roadLoadColor(0.6)} /> busy
            </li>
            <li>
              <Swatch kind="line" color={roadLoadColor(1)} /> jammed
            </li>
            <li>
              <Swatch kind="square" color="#1a1a1a" /> car
            </li>
          </ul>
        </>
      )}
    </details>
  )
}

/** Small name tags next to each place people come from. */
export function SpawnTags({ layout }: { layout: Layout }) {
  const map = useMap()
  const tags = useMemo(() => spawnTags(layout), [layout])
  useEffect(() => {
    if (!map) return
    const markers = tags.map((t) => {
      const el = document.createElement('div')
      el.className = 'spawn-tag'
      el.textContent = t.label
      const at = toLatLng(t.p, layout.origin)
      return new Marker({ element: el, anchor: 'left', offset: [10, 0] }).setLngLat([at.lng, at.lat]).addTo(map)
    })
    return () => markers.forEach((m) => m.remove())
  }, [map, tags, layout.origin])
  return null
}
