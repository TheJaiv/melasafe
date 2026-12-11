import { STEPS, type StepId } from './Steps'

/** One localStorage key: a JSON list of the steps whose first-run hint was dismissed. */
export const HINTS_KEY = 'melasafe.hints.v1'

/** One line per step, on how to use it. The step's own hint (Steps.tsx) already says what it is for. */
export const HINTS: Record<StepId, string> = {
  place: 'Search for your venue, or press Open the temple demo to see a finished example.',
  draw: 'Pick a shape, then tap the map to place it. For lines and areas, press Done at the end.',
  scenario: 'Pick a preset, then change the numbers if you know them.',
  run: 'Press Run simulation. Your plan opens when it finishes.',
  fix: 'Press Find safer layouts, then Check and compare.',
  plan: 'Tap an item to see it on the map. The safety plan text is further down.',
}

type Store = Pick<Storage, 'getItem' | 'setItem'>

export function readDismissed(store: Store | null): StepId[] {
  try {
    const v: unknown = JSON.parse(store?.getItem(HINTS_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is StepId => STEPS.some((s) => s.id === x)) : []
  } catch {
    return []
  }
}

/** Marks a step's hint as dismissed and returns the new list. A blocked storage still gives the new list (it just will not last). */
export function dismissHint(store: Store | null, step: StepId): StepId[] {
  const next = readDismissed(store)
  if (!next.includes(step)) next.push(step)
  try {
    store?.setItem(HINTS_KEY, JSON.stringify(next))
  } catch {
    // storage blocked: the hint comes back next visit, nothing else breaks
  }
  return next
}
