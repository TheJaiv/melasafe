// B53: the run's alert cards (A44) and this place's live event (C25), for the On the day page and the For visitors block.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { crowdAlerts, type AlertCard } from '../sim/alerts'
import { checkAlertsInWorker } from '../sim/alertsInWorker'
import { visitorSummary } from '../sim/visitor'
import type { EventPlan, Layout, Scenario, SimResult } from '../shared/types'
import { ensureEvent, eventFor, placeKey, subscribe, type Live } from './liveEvent'
import { reachOf } from './results/reach'
import { isExitRun } from './firstScreens'

// One check per run, however many times the pages are opened: it takes about 16 s on the Pushkar example.
const checked = new WeakMap<SimResult, Map<number, Promise<AlertCard[]>>>()

/** The cards, at once unchecked and then with each one's check. Null when there is nothing honest to send (as for visitors). */
export function useAlertCards(layout: Layout, scenario: Scenario, result: SimResult, plan: EventPlan): { cards: AlertCard[] | null; checking: boolean } {
  const unchecked = useMemo(() => {
    if (result.frames.length === 0 || isExitRun(scenario) || reachOf(result, scenario).level === 'none') return null
    const summary = visitorSummary(layout, scenario, result, plan)
    return summary ? crowdAlerts(layout, scenario, result, summary) : null
  }, [layout, scenario, result, plan])
  const [done, setDone] = useState<{ from: AlertCard[]; cards: AlertCard[] } | null>(null)
  const limit = plan.safeLimit ?? 0

  useEffect(() => {
    if (!unchecked?.length) return
    let live = true
    const runs = checked.get(result) ?? new Map<number, Promise<AlertCard[]>>()
    checked.set(result, runs)
    let run = runs.get(limit)
    if (!run) {
      run = checkAlertsInWorker(layout, scenario, unchecked, limit).done
      runs.set(limit, run)
    }
    run
      .then((cards) => live && setDone({ from: unchecked, cards }))
      // No check is not a reason to hide the cards: they say "not checked".
      .catch(() => live && setDone({ from: unchecked, cards: unchecked }))
    return () => {
      live = false
    }
  }, [unchecked, layout, scenario, result, limit])

  const ready = done && done.from === unchecked ? done.cards : null
  return { cards: ready ?? unchecked, checking: !!unchecked?.length && !ready }
}

/** The saved event id of this place, kept up to date: the plan link carries it. */
export const useEventId = (layout: Layout): string | null => useSyncExternalStore(subscribe, () => eventFor(layout))

/** This place's live event, made the first time a visitor link is wanted. Null while asking. */
export function useLive(layout: Layout, wanted: boolean): Live | null {
  const [live, setLive] = useState<{ place: string; live: Live } | null>(null)
  const place = placeKey(layout)
  useEffect(() => {
    if (!wanted) return
    let on = true
    void ensureEvent(layout).then((l) => on && setLive({ place, live: l }))
    return () => {
      on = false
    }
    // The place is what matters, not every redraw of it.
  }, [place, wanted])
  return live?.place === place ? live.live : null
}
