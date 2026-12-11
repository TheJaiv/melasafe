import { describe, expect, it } from 'vitest'
import { commitLane, markReady, parseDecisions, parseLanes, parseTask } from '../../scripts/board-status.mjs'

const task = `# C05 Training rows from the simulator

- Lane: C (AI, Adaption, status)
- Depends on: C04, A10, A11
- Files: ai/build_rows.py
- Owner: Jaiv (lane C agent)
- Started: Fri 11 Dec 20:05 IST

## Goal

Something.

## Handoff

Next step: run it.

## Result

1,200 rows, 10% held out.
`

describe('board-status', () => {
  it('reads a task file', () => {
    const t = parseTask('C05-training-rows-from-the-simulator.md', task)
    expect(t).toEqual({
      id: 'C05',
      lane: 'C',
      title: 'Training rows from the simulator',
      owner: 'Jaiv (lane C agent)',
      started: 'Fri 11 Dec 20:05 IST',
      dependsOn: ['C04', 'A10', 'A11'],
      result: '1,200 rows, 10% held out.',
    })
  })

  it('treats empty fields and "none" as empty', () => {
    const t = parseTask('C01-status-page.md', '# C01 Status page\n\n- Depends on: none\n- Owner:\n- Started:\n\n## Result\n')
    expect(t.dependsOn).toEqual([])
    expect(t.owner).toBe('')
    expect(t.result).toBe('')
  })

  it('reads the lanes table', () => {
    const lanes = parseLanes(
      '| Lane | Running now | Since (IST) |\n| --- | --- | --- |\n| A - Simulation | Aditya, MacBook | 20:04 |\n| B - App | free | |\n',
    )
    expect(lanes).toEqual([
      { lane: 'A - Simulation', running: 'Aditya, MacBook', since: '20:04' },
      { lane: 'B - App', running: 'free', since: '' },
    ])
  })

  it('reads questions and decisions, skipping the placeholder', () => {
    const d = parseDecisions(
      '# Decisions\n\n## Questions for humans\n\n(Agents: add questions here.)\n\n- [C 20:10] Which model?\n\n## Decided\n\n- 19:50 - Map: MapLibre.\n- 19:50 - Sim in browser.\n',
    )
    expect(d.questions).toEqual(['[C 20:10] Which model?'])
    expect(d.decisions).toEqual(['19:50 - Map: MapLibre.', '19:50 - Sim in browser.'])
  })

  it('groups commits by lane prefix', () => {
    expect(commitLane('[A] claim A01')).toBe('A')
    expect(commitLane('[C] done C01')).toBe('C')
    expect(commitLane('Set up MelaSafe')).toBe('other')
  })

  it('marks todo tasks ready when every dependency is done', () => {
    const base = { lane: 'C', title: '', owner: '', started: '', result: '' }
    const todo = [
      { ...base, id: 'C03', dependsOn: ['C02'] },
      { ...base, id: 'C05', dependsOn: ['C04', 'A10'] },
      { ...base, id: 'C02', dependsOn: [] },
    ]
    const done = [{ ...base, id: 'C02', dependsOn: [] }, { ...base, id: 'C04', dependsOn: [] }]
    expect(markReady(todo, done).map((t) => t.ready)).toEqual([true, false, true])
  })
})
