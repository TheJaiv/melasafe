import { useEffect, useMemo, useState } from 'react'
import { savedLang } from '../home/lang'
import { demoLayout } from '../../demos/demoBuildings'
import { DemoMap } from '../../demos/DemoMap'
import { SavedNote } from '../../demos/SavedNote'
import { useSavedResult } from '../../demos/useSavedResult'
import type { FixResult, Layout, Scenario, Vec2 } from '../../shared/types'
import { Compare } from '../Compare'
import { DrawingWarnings } from '../DrawingWarnings'
import { loadLayout } from '../editor/editorModel'
import { nearestLabel, nextActions, verdictCard } from '../eventPlanView'
import { planLink, planPayload } from '../planLink'
import { PrintPack } from '../PrintPack'
import { worthListing } from '../fixCompare'
import { isNoWayLine, reachOf } from '../results/reach'
import { Results } from '../results/Results'
import { type Paths, runLayout } from '../entrances'
import { isMapBuilding } from '../tileBuildings'
import { useEventPlan } from '../useEventPlan'
import { useFixIt } from '../useFixIt'
import { inputKey, useSimulation } from '../useSimulation'
import { notAlreadyOffered, ownIdeas } from './ideas'
import { MakeSafer } from './MakeSafer'
import { answerMessage, expertWouldReplace, headline, isRough, limitAssumes, limitLeavesOut, NOTHING_FOUND, notCounted, notCountedShort, onOpenGround, printNote, theirFigure } from './simple'

/** Screen 4: is it safe, how many can it hold, what do I do. `layout` and `scenario` are frozen for the run.
 * `buildings`: the map's buildings around a place of the person's own; null for the example, or if they did not load.
 * `changes`: fixes already taken from "Make it safer"; the answer is for the event with them made. */
export function Answer({
  layout,
  scenario,
  example,
  buildings,
  paths,
  changes,
  onUse,
  onUndo,
  onAgain,
  onFixWay,
}: {
  layout: Layout
  scenario: Scenario
  example: boolean
  buildings: Vec2[][] | 'loading' | null
  /** The map's roads, paths and lawns there (A38). */
  paths?: Paths
  changes: string[]
  onUse: (f: FixResult) => void
  onUndo: () => void
  /** Back to the questions, with everything typed still there. */
  onAgain: () => void
  /** Back to the question that let nobody in (B45): the entrance, or where people come from when the place is open ground. */
  onFixWay: () => void
}) {
  const sim = useSimulation()
  const [note, setNote] = useState('')
  // B47: the papers' language, from the results header's English / हिंदी switch.
  const [language, setLanguage] = useState(savedLang)
  const fixit = useFixIt()
  const waiting = buildings === 'loading'
  // As the Expert view does (B30): the run sees the map's buildings; the drawing that is kept and shared does not.
  // The place people go has its walls and entrances there too (B37); the example runs as its demo does, so both give the same numbers.
  const walked = useMemo(() => (example ? demoLayout(layout) : runLayout(layout, Array.isArray(buildings) ? buildings : null, paths)), [layout, buildings, paths, example])
  const blocked = walked.elements.some(isMapBuilding)
  useEffect(() => {
    if (!waiting) void sim.run(walked, scenario)
  }, [walked, scenario, waiting])

  const live = !waiting && sim.state.status === 'done' && sim.state.inputKey === inputKey(walked, scenario) ? sim.state.result : null
  // B46: the example is the Pushkar demo, so it has the demo's saved result until the live run takes over.
  const saved = useSavedResult(example && changes.length === 0 ? 'pushkar' : null, walked, scenario)
  const result = live ?? saved?.result ?? null
  const event = useEventPlan(walked, scenario, live, undefined, saved)
  const plan = result ? event.plan : null
  const reach = result ? reachOf(result, scenario).level : 'all'

  const skipped = notCounted(layout, scenario, blocked)
  const onPaper = printNote(skipped, changes)
  // The printed plan carries the same warning (see simple.css).
  useEffect(() => {
    if (!onPaper) return
    document.body.dataset.checkNote = onPaper // PrintPack reads it, to leave room for it on the page
    document.body.style.setProperty('--check-note', JSON.stringify(onPaper))
    return () => {
      delete document.body.dataset.checkNote
      document.body.style.removeProperty('--check-note')
    }
  }, [onPaper])

  async function openExpert() {
    let saved: Layout | null = null
    try {
      saved = loadLayout(localStorage)
    } catch {
      // storage blocked: nothing saved to lose
    }
    if (expertWouldReplace(saved, layout)) {
      const ok = window.confirm(
        `The Full planner already has your drawing of ${saved!.name}. Opening this one replaces it, with its event numbers. Continue?`,
      )
      if (!ok) return setNote('Kept your saved drawing. The Full planner was not opened.')
    }
    if (example && !changes.length) return location.assign('/plan?demo=pushkar')
    location.assign(await planLink(location.origin, planPayload(layout, scenario, example ? { demo: 'pushkar' } : 'tiles')))
  }

  const rough = isRough(layout)
  const made = plan && result ? verdictCard(plan, scenario, nearestLabel(layout, result.metrics.peakDensityAt), event.checking) : null
  const card = made && rough ? { ...made, limit: onOpenGround(made.limit, blocked, layout.elements.some((e) => e.kind === 'gate')) } : made
  const head = plan ? headline(plan.verdict, rough) : ''
  const found = plan ? nextActions(plan, scenario) : []
  const actions = [...changes, ...(found.length ? found : [NOTHING_FOUND])]
  const tone = plan?.verdict === 'unsafe' ? 'worse' : plan?.verdict === 'tight' || rough ? 'small' : 'safer'

  // Ideas first, so their place in the list does not move when the search finishes.
  const limit = !plan || event.checking ? null : (plan.safeLimitRange?.low ?? plan.safeLimit)
  const search = fixit.search
  const crowded = plan?.verdict === 'tight' && result ? result.metrics.peakDensity : 0
  const own = ownIdeas(walked, scenario, limit, !example, crowded)
  // Filtered here, where the list is made: the check, the compare maps and "Use this" all count places in this one list.
  const options = [...own, ...(search.status === 'done' ? notAlreadyOffered(own, search.fixes.filter((f) => worthListing(result?.metrics ?? null, search.baseScore, f))) : [])]
  const check = fixit.check
  const compared = check?.status === 'done' && result ? check.result : null

  return (
    <Results
      language={language}
      onLanguage={setLanguage}
      layout={layout}
      runLayout={walked}
      scenario={scenario}
      result={result}
      event={event}
      head={head}
      tone={tone}
      limitNote={rough ? limitLeavesOut(blocked, layout.elements.some((e) => e.kind === 'gate')) : undefined}
      assumes={!example && card?.limit ? limitAssumes(layout) : undefined}
      cause={card ? theirFigure(card.cause, example) : null}
      notCounted={example ? [] : skipped}
      notCountedShort={example ? '' : notCountedShort(layout, scenario)}
      noBuildings={!example && buildings === null}
      estimate={example}
      nothingToDo={NOTHING_FOUND}
      onFixWay={{ label: 'Change answers', go: onFixWay }}
      saved={saved && event.recheck && <SavedNote state={event.recheck} saved={saved.plan} sim={sim.state} onRun={() => void sim.run(walked, scenario)} />}
      still={saved && <DemoMap id="pushkar" title={layout.name} />}
      waiting={
        sim.state.status === 'error' ? (
          <>
            <p role="alert">The check did not finish: {sim.state.message}</p>
            <button type="button" className="btn btn-main" onClick={() => void sim.run(walked, scenario)}>
              Try again
            </button>
          </>
        ) : (
          <>
            <h1 aria-live="polite">{waiting ? 'Reading the buildings from the map…' : 'Walking your crowd through the place…'}</h1>
            <span className="progress" role="progressbar" aria-label="Checking">
              <span className="progress-bar" style={{ display: 'block', width: `${Math.round((sim.state.status === 'running' ? sim.state.progress : 0) * 100)}%` }} />
            </span>
            <p className="muted">When it is done, everything named above opens.</p>
          </>
        )
      }
      warnings={
        result && (
          <>
            {result.warnings?.filter((w) => reach === 'all' || !isNoWayLine(w)).map((w) => (
              <p key={w} role="alert">
                {w}
              </p>
            ))}
            <DrawingWarnings layout={layout} />
          </>
        )
      }
      changes={
        changes.length > 0 && (
          <p>
            <strong>Only if you do this:</strong> {changes.join('; ')}.{' '}
            <button type="button" className="link-button" onClick={onUndo}>
              Undo
            </button>
          </p>
        )
      }
      safer={
        plan &&
        result && (
          <MakeSafer
            layout={walked}
            scenario={scenario}
            before={result.metrics}
            overflowCars={result.overflowCars ?? 0}
            options={options}
            found={options.length - own.length}
            busy={event.checking}
            fixit={fixit}
            onUse={(f) => {
              fixit.reset()
              onUse(f)
            }}
          />
        )
      }
      checked={compared && result ? { before: result.metrics, after: compared.metrics } : null}
      compare={
        compared &&
        result &&
        check && (
          <Compare
            plain={false}
            startClock={scenario.startClock}
            before={{ label: 'As it is now', layout, result }}
            after={{ label: 'With the change', layout: options[check.index]?.layout ?? layout, result: compared, highlightId: options[check.index]?.fix.targetId }}
          />
        )
      }
      pack={(part) =>
        plan &&
        result && (
          <PrintPack
            part={part}
            plan={plan}
            checking={event.checking}
            layout={layout}
            scenario={scenario}
            peakAt={result.metrics.peakDensityAt}
            realMap
            safety={null}
            metrics={result.metrics}
            result={result}
            language={language}
            roadsFrom={example ? { demo: 'pushkar' } : 'tiles'}
            quick={example ? undefined : head}
            guests={example}
            answer={card && !event.checking ? answerMessage(layout.name, head, card, actions, skipped, changes) : undefined}
          />
        )
      }
      edit={
        <>
          <button type="button" className="btn" onClick={reach === 'none' && !example ? onFixWay : onAgain}>
            {example ? 'Check my own event' : 'Change answers'}
          </button>
          <button type="button" className="btn" onClick={() => void openExpert()}>
            Draw more detail
          </button>
        </>
      }
      links={
        <nav aria-label="More on MelaSafe">
          {note && <span role="status">{note}</span>}
          <a href="/demos">Example events</a>
          <a href="/validation">How accurate is it?</a>
        </nav>
      }
    />
  )
}
