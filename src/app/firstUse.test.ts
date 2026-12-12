import { describe, expect, it } from 'vitest'
import { TOOL_GROUPS } from './editor/EditorPanel'
import { TOOL_INFO } from './editor/editorModel'
import { clockValue, minutesFromStart } from './scenario'

describe('arrival clock times', () => {
  it('turns minutes after the start into a clock and back', () => {
    expect(clockValue('05:00', 120)).toBe('07:00')
    expect(minutesFromStart('05:00', '07:00')).toBe(120)
    expect(minutesFromStart('23:00', '01:00')).toBe(120)
  })

  it('reads a time before the start as the start', () => {
    expect(minutesFromStart('18:00', '17:30')).toBe(0)
  })
})

describe('TOOL_GROUPS', () => {
  it('shows every drawing tool once', () => {
    expect(TOOL_GROUPS.flatMap((g) => g.tools).sort()).toEqual(Object.keys(TOOL_INFO).sort())
  })
})
