import { useEffect, useRef, useState } from 'react'
import { EditorLayer } from './app/editor/EditorLayer'
import { EditorPanel } from './app/editor/EditorPanel'
import { useEditor } from './app/editor/useEditor'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Playback } from './app/PlaybackLayer'
import { PlanOverlayLayer, PlanOverlayPanel, usePlanOverlay } from './app/PlanOverlay'
import { normalizeScenario, PRESETS } from './app/scenario'
import { RunPanel, ScenarioPanel } from './app/ScenarioPanel'
import { Compare } from './app/Compare'
import { EventPlanLayer, MapFocus } from './app/EventPlanLayer'
import { EventPlanPanel } from './app/EventPlanPanel'
import { ExampleButton } from './app/ExampleButton'
import { FixPanel } from './app/FixPanel'
import { MapLegend, SpawnTags } from './app/MapLegend'
import { adviseRequest } from './app/plan'
import { PlanPanel, usePlan, VolunteerPins } from './app/PlanPanel'
import { MapGrab, PrintPack } from './app/PrintPack'
import { Shell } from './app/Shell'
import { SketchUpload } from './app/SketchUpload'
import type { StepId } from './app/Steps'
import { useEventPlan } from './app/useEventPlan'
import { useFixIt } from './app/useFixIt'
import { inputKey, useSimulation } from './app/useSimulation'
import { findDemo } from './demos/demos'
import { DemosPage } from './demos/DemosPage'
import { kartikPurnimaMorning } from './shared/examples'
import type { Language, Layout, Scenario, Vec2 } from './shared/types'
import { StatusPage } from './status/StatusPage'

const SCENARIO_KEY = 'melasafe.scenario.v1'
const PLAN_VIEW_KEY = 'melasafe.planView.v1'

function loadScenario(): Scenario {
  try {
    const s = JSON.parse(localStorage.getItem(SCENARIO_KEY) ?? 'null') as Scenario | null
    if (s && typeof s.walkers === 'number' && typeof s.mode === 'string') return normalizeScenario(s)
  } catch {
    // ignore broken storage
  }
  return PRESETS[1].scenario
}

export default function App() {
  const path = location.pathname.replace(/\/+$/, '')
  if (path === '/status') return <StatusPage />
  if (path === '/demos') return <DemosPage />
  return <Main />
}

function Main() {
  const editor = useEditor()
  const { layout } = editor
  const planImage = usePlanOverlay(editor)
  const [scenario, setScenario] = useState<Scenario>(loadScenario)
  const sim = useSimulation()
  const fixit = useFixIt()
  const plan = usePlan()
  const [language, setLanguage] = useState<Language>('en')
  const [step, setStep] = useState<StepId>('place')
  // Plan view hides the real map for made-up venues (generated and sample demos), whose roads do not match it.
  const [planView, setPlanView] = useState(() => {
    try {
      return localStorage.getItem(PLAN_VIEW_KEY) === '1'
    } catch {
      return false
    }
  })

  const baseKey = inputKey(layout, scenario)
  const base = sim.state.status === 'done' && sim.state.inputKey === baseKey ? sim.state.result : null
  // A fix that was checked in full in the Fix it step goes into the plan too.
  const tested =
    fixit.search.status === 'done' && fixit.check?.status === 'done'
      ? { fix: fixit.search.fixes[fixit.check.index].fix, after: fixit.check.result.metrics }
      : undefined
  const planKey = JSON.stringify([baseKey, language, tested?.fix.description ?? ''])
  const event = useEventPlan(layout, scenario, base, tested?.fix)
  const [focus, setFocus] = useState<{ p: Vec2; n: number } | null>(null)

  // A run that finishes while on the Run step lands on the plan: the answer first, the animation on request.
  const lastStatus = useRef(sim.state.status)
  useEffect(() => {
    if (lastStatus.current === 'running' && sim.state.status === 'done') setStep((s) => (s === 'run' ? 'plan' : s))
    lastStatus.current = sim.state.status
  }, [sim.state.status])

  function openDemo(demo: Layout, demoScenario: Scenario = kartikPurnimaMorning, madeUp = false) {
    fixit.reset()
    editor.replaceLayout(demo)
    setPlanView(madeUp)
    setScenario(demoScenario)
    setStep('run')
    sim.run(demo, demoScenario)
  }

  // /?demo=<id> from the /demos page (B13): open that demo and run it. The URL is cleared first,
  // so a reload (or StrictMode's second effect run) does not open it twice.
  useEffect(() => {
    const demo = findDemo(new URLSearchParams(location.search).get('demo'))
    if (!demo) return
    history.replaceState(null, '', '/')
    void demo.load().then((l) => openDemo(l, demo.scenario, demo.kind !== 'real'))
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(PLAN_VIEW_KEY, planView ? '1' : '0')
    } catch {
      // storage blocked: fine
    }
  }, [planView])

  useEffect(() => {
    try {
      localStorage.setItem(SCENARIO_KEY, JSON.stringify(scenario))
    } catch {
      // storage blocked: fine, it just won't survive a reload
    }
  }, [scenario])

  return (
    <Shell
      step={step}
      onStep={setStep}
      map={(step) => {
        // Fix it with a checked fix open: before and after side by side.
        const { search, check } = fixit
        if (step === 'fix' && base && search.status === 'done' && check?.status === 'done') {
          const chosen = search.fixes[check.index]
          return (
            <Compare
              plain={planView}
              before={{ label: 'Your layout', layout, result: base }}
              after={{
                label: `With the fix: ${chosen.fix.description}`,
                layout: chosen.layout,
                result: check.result,
                highlightId: chosen.fix.targetId,
              }}
            />
          )
        }
        return (
          <MapView origin={layout.origin} walkArea={layout.walkArea} plain={planView} onShowRealMap={() => setPlanView(false)}>
            <PlanOverlayLayer overlay={planImage} visible={step === 'draw'} />
            <EditorLayer editor={editor} active={step === 'draw'} />
            <MapGrab />
            <SpawnTags layout={layout} />
            <MapLegend
              layout={layout}
              running={sim.state.status === 'done' && (step === 'run' || step === 'fix')}
              plan={step === 'plan' && !!event.plan}
            />
            {sim.state.status === 'done' && (step === 'run' || step === 'fix') && <Playback result={sim.state.result} layout={layout} />}
            {step === 'plan' && event.plan && <EventPlanLayer plan={event.plan} layout={layout} />}
            {step === 'plan' && <MapFocus to={focus} layout={layout} />}
            {step === 'plan' && !event.plan && plan.state.status === 'done' && (
              <VolunteerPins spots={plan.state.plan.volunteerSpots} origin={layout.origin} />
            )}
          </MapView>
        )
      }}
      panel={(step) => {
        if (step === 'place')
          return (
            <>
              <ExampleButton onLoad={(l) => openDemo(l)} />
              <PlaceSearch
                onPick={(p) => {
                  setPlanView(false)
                  editor.setOrigin({ lat: p.lat, lng: p.lng })
                }}
              />
            </>
          )
        if (step === 'draw')
          return (
            <>
              <EditorPanel editor={editor} />
              <PlanOverlayPanel overlay={planImage} editor={editor} />
              <SketchUpload shapeCount={layout.elements.length} onLoad={(elements) => editor.replaceLayout({ ...layout, elements })} />
            </>
          )
        if (step === 'scenario') return <ScenarioPanel scenario={scenario} onChange={setScenario} />
        if (step === 'run')
          return (
            <RunPanel
              layout={layout}
              scenario={scenario}
              sim={sim.state}
              onRun={() => sim.run(layout, normalizeScenario(scenario))}
              onCancel={sim.cancel}
            />
          )
        if (step === 'fix')
          return (
            <FixPanel
              layout={layout}
              scenario={scenario}
              sim={sim.state}
              fixit={fixit}
              onRunBaseline={() => sim.run(layout, normalizeScenario(scenario))}
              onUse={(fixed) => {
                fixit.reset()
                editor.replaceLayout(fixed)
                setStep('run')
                sim.run(fixed, normalizeScenario(scenario))
              }}
            />
          )
        if (step === 'plan')
          return (
            <>
              {event.plan && base && (
                <EventPlanPanel
                  plan={event.plan}
                  mock={event.mock}
                  checking={event.checking}
                  layout={layout}
                  scenario={scenario}
                  peakAt={base.metrics.peakDensityAt}
                  onFocus={(p) => setFocus((f) => ({ p, n: (f?.n ?? 0) + 1 }))}
                  onSeeCrowd={() => setStep('run')}
                />
              )}
              {event.plan && base && (
                <PrintPack
                  plan={event.plan}
                  mock={event.mock}
                  checking={event.checking}
                  layout={layout}
                  scenario={scenario}
                  peakAt={base.metrics.peakDensityAt}
                  realMap={!planView}
                  safety={plan.state.status === 'done' && plan.state.key === planKey ? plan.state.plan : null}
                />
              )}
              {event.plan && <h3 className="plan-section">Safety plan text</h3>}
              <PlanPanel
                ready={!!base}
                running={sim.state.status === 'running'}
                state={plan.state}
                stale={plan.state.status === 'done' && plan.state.key !== planKey}
                language={language}
                onLanguage={setLanguage}
                onRunFirst={() => sim.run(layout, normalizeScenario(scenario))}
                onAsk={() =>
                  base &&
                  plan.ask(
                    {
                      ...adviseRequest(layout, normalizeScenario(scenario), base.metrics, language, tested),
                      ...(event.plan && !event.mock ? { eventPlan: event.plan } : {}),
                    },
                    planKey,
                  )
                }
              />
            </>
          )
        return null
      }}
    />
  )
}
