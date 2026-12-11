import { useCallback, useEffect, useRef, useState } from 'react'
import { exampleTemple } from '../../shared/examples'
import type { ElementKind, LatLng, Layout, LayoutElement, Vec2 } from '../../shared/types'
import { draftIsFull, finishShape, loadLayout, moveElement, saveLayout } from './editorModel'

function storage() {
  return typeof localStorage === 'undefined' ? null : localStorage
}

/** Points tapped twice in a row (a double-click also fires two clicks) count once. */
function dedupe(points: Vec2[]): Vec2[] {
  return points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.5)
}

/** One Layout plus the drawing state, saved to localStorage on every change. */
export function useEditor() {
  const [layout, setLayout] = useState<Layout>(() => {
    const s = storage()
    return (s && loadLayout(s)) || exampleTemple
  })
  const [tool, setToolState] = useState<ElementKind | null>(null)
  const [draft, setDraft] = useState<Vec2[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    const s = storage()
    if (s) saveLayout(s, layout)
  }, [layout])

  const commit = useCallback(
    (kind: ElementKind, points: Vec2[]) => {
      setLayout((l) => {
        const el = finishShape(kind, dedupe(points), l.elements, l.roads)
        if (!el) return l
        setSelectedId(el.id)
        return { ...l, elements: [...l.elements, el] }
      })
      setDraft([])
    },
    [],
  )

  const setTool = useCallback((kind: ElementKind | null) => {
    setToolState(kind)
    setDraft([])
    setSelectedId(null)
  }, [])

  // Map events can arrive faster than React re-renders, so read the draft from a ref, not the closure.
  const draftRef = useRef<Vec2[]>([])
  draftRef.current = draft
  const addPoint = useCallback(
    (p: Vec2) => {
      if (!tool) return
      const next = dedupe([...draftRef.current, p])
      draftRef.current = next
      if (draftIsFull(tool, next.length)) {
        draftRef.current = []
        commit(tool, next)
      } else setDraft(next)
    },
    [tool, commit],
  )

  const finish = useCallback(() => {
    if (!tool) return
    const points = draftRef.current
    draftRef.current = []
    commit(tool, points)
  }, [tool, commit])

  const cancel = useCallback(() => setDraft([]), [])

  const update = useCallback((id: string, patch: Partial<LayoutElement>) => {
    setLayout((l) => ({ ...l, elements: l.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))
  }, [])

  const move = useCallback((id: string, dx: number, dy: number) => {
    setLayout((l) => ({ ...l, elements: l.elements.map((e) => (e.id === id ? moveElement(e, dx, dy) : e)) }))
  }, [])

  const remove = useCallback((id: string) => {
    setLayout((l) => ({ ...l, elements: l.elements.filter((e) => e.id !== id) }))
    setSelectedId(null)
  }, [])

  const replaceLayout = useCallback((next: Layout) => {
    setLayout(next)
    setDraft([])
    setSelectedId(null)
  }, [])

  const setOrigin = useCallback((origin: LatLng) => setLayout((l) => ({ ...l, origin })), [])

  return { layout, tool, draft, selectedId, setTool, addPoint, finish, cancel, select: setSelectedId, update, move, remove, replaceLayout, setOrigin }
}

export type Editor = ReturnType<typeof useEditor>
