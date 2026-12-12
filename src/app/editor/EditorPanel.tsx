import { Fragment, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { pushkarTemple } from '../../shared/examples'
import type { GateRole } from '../../shared/types'
import { canFinish, isDrawnRoad, KIND_INFO, parseLayoutJson, serializeLayout, TOOL_INFO, type Tool } from './editorModel'
import { spawnShares } from '../../sim/shares'
import type { Editor } from './useEditor'

const ROLES: GateRole[] = ['entry', 'exit', 'both']

/** The drawing tools by what they are for. Every tool in TOOL_INFO appears once (checked in firstUse.test.ts). */
export const TOOL_GROUPS: { title: string; tools: Tool[] }[] = [
  { title: 'People: where to and from', tools: ['target', 'spawn'] },
  { title: 'Ways in and out', tools: ['gate', 'dropoff'] },
  { title: 'Walls and roads', tools: ['wall', 'barrier', 'road'] },
  { title: 'Areas', tools: ['parking', 'stall'] },
]

/** Draw step: tools, the selected element's settings, and export / import. */
export function EditorPanel({ editor }: { editor: Editor }) {
  const { layout, tool, draft, selectedId } = editor
  const selected = layout.elements.find((e) => e.id === selectedId) ?? null
  const selectedRoad = selectedId && isDrawnRoad(selectedId) ? (layout.roads.segments.find((r) => r.id === selectedId) ?? null) : null
  const [message, setMessage] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  // Keyboard: Enter finishes, Escape cancels, Delete removes the selected element.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      if (e.key === 'Enter' && editor.tool) editor.finish()
      else if (e.key === 'Escape') editor.tool ? editor.cancel() : editor.select(null)
      else if ((e.key === 'Delete' || e.key === 'Backspace') && editor.selectedId) editor.remove(editor.selectedId)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editor])

  function exportJson() {
    const blob = new Blob([serializeLayout(layout)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${layout.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'layout'}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  async function importJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const r = parseLayoutJson(await file.text())
    if (r.ok) {
      editor.replaceLayout(r.layout)
      setMessage(`Loaded ${file.name}.`)
    } else setMessage(r.error)
  }

  return (
    <div className="editor">
      <div className="tool-grid" role="toolbar" aria-label="Drawing tools">
        <button
          type="button"
          className={tool === null ? 'tool tool-on' : 'tool'}
          aria-pressed={tool === null}
          onClick={() => editor.setTool(null)}
        >
          Select / move
        </button>
        {TOOL_GROUPS.map((g) => (
          <Fragment key={g.title}>
            <p className="tool-group">{g.title}</p>
            {g.tools.map((k) => (
              <button
                type="button"
                key={k}
                className={tool === k ? 'tool tool-on' : 'tool'}
                aria-pressed={tool === k}
                onClick={() => editor.setTool(k)}
              >
                {TOOL_INFO[k].label}
              </button>
            ))}
          </Fragment>
        ))}
      </div>

      {tool && (
        <div className="editor-box">
          <p>
            <strong>{TOOL_INFO[tool].label}:</strong> {TOOL_INFO[tool].hint}
          </p>
          <p className="muted small">
            Drag to move the map. {draft.length} point{draft.length === 1 ? '' : 's'} so far.
          </p>
          <div className="row">
            <button type="button" className="btn" disabled={!canFinish(tool, draft.length)} onClick={editor.finish}>
              Done
            </button>
            <button type="button" className="btn" disabled={draft.length === 0} onClick={editor.cancel}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {!tool && selectedRoad && (
        <div className="editor-box">
          <p>
            <strong>Road you drew</strong> <span className="muted small">({selectedRoad.id})</span>
          </p>
          <label className="field">
            Name
            <input
              value={selectedRoad.name ?? ''}
              onChange={(e) => editor.updateRoad(selectedRoad.id, { name: e.target.value || undefined })}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={selectedRoad.oneway}
              onChange={(e) => editor.updateRoad(selectedRoad.id, { oneway: e.target.checked })}
            />{' '}
            One-way, in the direction it was drawn
          </label>
          <button type="button" className="btn" onClick={() => editor.remove(selectedRoad.id)}>
            Delete road
          </button>
        </div>
      )}
      {!tool && !selected && !selectedRoad && <p className="muted small">Tap a shape on the map to change, move or delete it.</p>}

      {!tool && selected && (
        <div className="editor-box">
          <p>
            <strong>{KIND_INFO[selected.kind].label}</strong> <span className="muted small">({selected.id})</span>
          </p>
          <p className="muted small">Drag it on the map to move it.</p>
          <label className="field">
            Name
            <input value={selected.label ?? ''} onChange={(e) => editor.update(selected.id, { label: e.target.value || undefined })} />
          </label>
          {selected.kind === 'gate' && (
            <>
              <div className="field">
                Used for
                <div className="row" role="group" aria-label="Gate use">
                  {ROLES.map((r) => (
                    <button
                      type="button"
                      key={r}
                      className={(selected.role ?? 'both') === r ? 'tool tool-on' : 'tool'}
                      aria-pressed={(selected.role ?? 'both') === r}
                      onClick={() => editor.update(selected.id, { role: r })}
                    >
                      {r === 'both' ? 'In and out' : r === 'entry' ? 'Entry only' : 'Exit only'}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field">
                Opening width (m)
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={selected.width ?? ''}
                  onChange={(e) =>
                    editor.update(selected.id, { width: e.target.value ? Math.max(0.5, Number(e.target.value)) : undefined })
                  }
                />
              </label>
            </>
          )}
          {selected.kind === 'parking' && (
            <label className="field">
              Cars it holds
              <input
                type="number"
                min={0}
                step={10}
                value={selected.capacity ?? 0}
                onChange={(e) => editor.update(selected.id, { capacity: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
              />
            </label>
          )}
          {selected.kind === 'spawn' && (
            <>
              <label className="field">
                Share of people arriving here
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={selected.share ?? 1}
                  onChange={(e) =>
                    // Empty goes back to the default, 1, so the field never holds nothing.
                    editor.update(selected.id, { share: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </label>
              <p className="muted small" aria-live="polite">
                About {Math.round((spawnShares(layout).get(selected.id) ?? 0) * 100)}% of people on foot. It counts against the other arrival
                points: 3 here and 1 at another means 75% and 25%.
              </p>
            </>
          )}
          {selected.kind === 'dropoff' && (
            <p className="muted small">
              {selected.roadId ? `On road ${selected.roadId}.` : 'Not on a road yet: roads load with the map data.'}
            </p>
          )}
          <button type="button" className="btn" onClick={() => editor.remove(selected.id)}>
            Delete
          </button>
        </div>
      )}

      <p className="muted small">
        {layout.elements.length} shape{layout.elements.length === 1 ? '' : 's'}. Saved in this browser.
      </p>
      <div className="row">
        <button type="button" className="btn" onClick={exportJson}>
          Export JSON
        </button>
        <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
          Import JSON
        </button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={importJson} />
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!confirmReset) return setConfirmReset(true)
            editor.replaceLayout(pushkarTemple)
            setConfirmReset(false)
            setMessage('Started again from the example.')
          }}
          onBlur={() => setConfirmReset(false)}
        >
          {confirmReset ? 'Tap again to replace' : 'Start from example'}
        </button>
      </div>
      {message && <p className="muted small">{message}</p>}
    </div>
  )
}
