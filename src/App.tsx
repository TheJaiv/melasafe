import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { EditorLayer } from './app/editor/EditorLayer'
import { DrawingWarnings } from './app/DrawingWarnings'
import { EditorPanel } from './app/editor/EditorPanel'
import { useEditor } from './app/editor/useEditor'
import { MapView } from './app/MapView'
import { PlaceSearch } from './app/PlaceSearch'
import { Playback } from './app/PlaybackLayer'
import { PlanOverlayLayer, PlanOverlayPanel, usePlanOverlay } from './app/PlanOverlay'
import { normalizeScenario, PRESETS } from './app/scenario'
import { RunPanel, ScenarioPanel } from './app/ScenarioPanel'
import { Assumptions } from './app/Assumptions'
import { Compare } from './app/Compare'
import { EventPlanLayer, MapFocus } from './app/EventPlanLayer'
import { EventPlanPanel } from './app/EventPlanPanel'
import { crushWindow } from './app/eventPlanView'
import { ExampleButton } from './app/ExampleButton'
import { FixPanel } from './app/FixPanel'
import { route } from './app/flow'
import { Home } from './app/Home'
import { MapLegend, SpawnTags } from './app/MapLegend'
import { isExample, placeAt } from './app/newPlace'
import { adviseRequest } from './app/plan'
import { PlanPanel, usePlan, VolunteerPins } from './app/PlanPanel'
import { MapGrab, PrintPack } from './app/PrintPack'
import { Shell } from './app/Shell'
import { SketchUpload } from './app/SketchUpload'
import type { StepId } from './app/Steps'
import { codeFromHash, decodePlan, type PlanPayload, type RoadsFrom } from './app/planLink'
import { fetchTileMap, withRoads } from './app/tileRoads'
import { isMapBuilding, withBuildings, withoutBuildings } from './app/tileBuildings'
import { bakedBuildings } from './demos/demoBuildings'
import { pushkarDemoScenario } from './demos/demos'
import { addEntrance, entranceQuestion, placeName, runLayout, type Paths } from './app/entrances'
import { Entrances } from './app/EntranceQuestion'
import { passesSaferRule, verdict as fixVerdict } from './app/fixCompare'
import { isExitRun } from './app/firstScreens'
import { useEventPlan } from './app/useEventPlan'
import { useTrafficPlan } from './app/useTrafficPlan'
import { TrafficLayer } from './app/TrafficLayer'
import { TrafficPanel } from './app/TrafficPanel'
import { SlotsPanel } from './app/SlotsPanel'
import { arrivalSlots, trafficAdvisory } from './app/trafficText'
import { tileRoadsLine, useTileRoads } from './app/useTileRoads'
import { useFixIt } from './app/useFixIt'
import { inputKey, useSimulation } from './app/useSimulation'
import { findDemo } from './demos/demos'
import { BacktestBox } from './app/BacktestBox'
import { expectedPeople } from './sim'
import { DemosPage } from './demos/DemosPage'
import type { ArrivalSlot, Language, Layout, RoadNetwork, Scenario, Vec2 } from './shared/types'
import { StatusPage } from './status/StatusPage'
import { ValidationPage } from './validation/ValidationPage'

const SimpleFlow = lazy(() => import('./app/simple/SimpleFlow'))

type PlanView = 'plan' | 'crowd' | 'safer' | 'traffic'
/** The traffic plan screen and its print page (B21) stay in the code but are hidden: the traffic plan search was cut (DECISIONS 09:45). */
const SHOW_TRAFFIC = false
/** Arrival slots are for events with a guest list (a society, a wedding), not open temples (DECISIONS 09:45). */
const GUEST_LIST_MAX = 2000
const PLAN_VIEWS = (
  [
    { id: 'plan', label: 'Plan' },
    { id: 'crowd', label: 'Watch the crowd' },
    { id: 'safer', label: 'Make it safer' },
    { id: 'traffic', label: 'Traffic' },
  ] as { id: PlanView; label: string }[]
).filter((v) => v.id !== 'traffic' || SHOW_TRAFFIC)

const SCENARIO_KEY = 'melasafe.scenario.v1'
const PLAN_VIEW_KEY = 'melasafe.planView.v1'
const ROADS_FROM_KEY = 'melasafe.roadsFrom.v1'
/** "Buildings on the map block walking" (B30): on unless switched off. */
const BUILDINGS_KEY = 'melasafe.buildings.v1'
const PATHS_KEY = 'melasafe.paths.v1'
/** What the map shows round a place of the user's own: buildings (B30), paths and open ground (A38). */
type Around = { buildings: Vec2[][] } & Paths

/** Where this layout's roads came from, for the plan link (B24): a demo's own roads, or the map tiles. */
function loadRoadsFrom(): RoadsFrom {
  try {
    const r = JSON.parse(localStorage.getItem(ROADS_FROM_KEY) ?? 'null') as RoadsFrom | null
    if (r && typeof r === 'object' && typeof r.demo === 'string') return r
  } catch {
    // ignore broken storage
  }
  return 'tiles'
}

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
  const page = route(location.pathname, location.search)
  if (page === 'status') return <StatusPage />
  if (page === 'demos') return <DemosPage />
  if (page === 'validation') return <ValidationPage />
  if (page === 'home') return <Home />
  if (page === 'check') return <Suspense fallback={null}><SimpleFlow /></Suspense>
  return <Main />
}

function Main() {
  const editor = useEditor()
  const { layout } = editor
  const planImage = usePlanOverlay(editor)
  const tileRoads = useTileRoads(editor)
  const [scenario, setScenario] = useState<Scenario>(loadScenario)
  const sim = useSimulation()
  const fixit = useFixIt()
  const plan = usePlan()
  const [language, setLanguage] = useState<Language>('en')
  const [step, setStep] = useState<StepId>('place')
  // Inside "Your plan": the plan itself, the crowd animation, or Make it safer (Fix it and compare).
  const [view, setView] = useState<PlanView>('plan')
  // Plan view hides the real map for made-up venues (generated and sample demos), whose roads do not match it.
  const [planNote, setPlanNote] = useState<string | undefined>()
  const [roadsFrom, setRoadsFrom] = useState<RoadsFrom>(loadRoadsFrom)
  const [linkDate, setLinkDate] = useState('')
  const [planView, setPlanView] = useState(() => {
    try {
      return localStorage.getItem(PLAN_VIEW_KEY) === '1'
    } catch {
      return false
    }
  })

  // B30: on a place picked on the map, the map's buildings block walking. They are merged into the layout the
  // simulation runs on (every run: the plan, Make it safer, the safe limit, If more come, the barricade check);
  // the editor, the print pack and the plan link keep the user's own layout. Demos keep their drawn layouts.
  const [buildingsOn, setBuildingsOn] = useState(() => {
    try {
      return localStorage.getItem(BUILDINGS_KEY) !== '0'
    } catch {
      return true
    }
  })
  const tb = tileRoads.buildings
  // A place of the user's own, not a demo. The built-in example (Pushkar) is a demo too, even before it is opened from a demo card.
  const ownPlace = roadsFrom === 'tiles' && !isExample(layout)
  const around = ownPlace && tb && tb.origin.lat === layout.origin.lat && tb.origin.lng === layout.origin.lng ? tb : null
  const mapBuildings = around?.buildings ?? null
  // A38: people keep to the map's roads and paths, and use lawns and other open ground when those are full. Off for a place whose
  // paths the map does not know.
  const [pathsOn, setPathsOn] = useState(() => {
    try {
      return localStorage.getItem(PATHS_KEY) !== '0'
    } catch {
      return true
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(PATHS_KEY, pathsOn ? '1' : '0')
    } catch {
      // storage blocked: fine
    }
  }, [pathsOn])
  // B37: on a place of the user's own, the place people go has walls with the entrances they marked. Demos keep their drawn layouts.
  // B36: the Pushkar and Kashi demos block walking through the map's buildings too, from outlines baked once, always on, so
  // the demo shows the numbers its card and the deck quote.
  const demoRun = (l: Layout) => {
    const baked = bakedBuildings(l.origin)
    return baked ? withBuildings(withoutBuildings(l), baked) : withoutBuildings(l)
  }
  const simFor = (l: Layout, found: Around | null = around, own = ownPlace) =>
    own ? runLayout(l, (buildingsOn && found?.buildings) || null, pathsOn ? found : null) : demoRun(l)
  const simLayout = useMemo(() => simFor(layout), [layout, around, buildingsOn, pathsOn, ownPlace])
  const question = useMemo(() => (ownPlace ? entranceQuestion(layout) : null), [layout, ownPlace])
  const [entranceFor, setEntranceFor] = useState<string | null>(null)
  const [entranceNote, setEntranceNote] = useState('')
  useEffect(() => {
    if (editor.tool) setEntranceFor(null) // drawing something else
  }, [editor.tool])
  function tapEntrance(p: Vec2): boolean {
    const place = entranceFor && layout.elements.find((e) => e.id === entranceFor)
    if (!place) return false
    const next = addEntrance(layout, place.id, p)
    if (!next) {
      setEntranceNote(`That is too far from ${placeName(place)}. Tap on its edge.`)
      return false // the tap can still pick a shape
    }
    setEntranceNote('')
    setEntranceFor(null)
    editor.replaceLayout(next)
    return true
  }
  const blocked = useMemo(() => (mapBuildings ? withBuildings(layout, mapBuildings).elements.filter(isMapBuilding).length : 0), [layout, mapBuildings])
  useEffect(() => {
    try {
      localStorage.setItem(BUILDINGS_KEY, buildingsOn ? '1' : '0')
    } catch {
      // storage blocked: fine
    }
  }, [buildingsOn])
  // A saved place from the map (after a reload): read its buildings again, as plan links do.
  useEffect(() => {
    if (roadsFrom !== 'tiles' || isExample(layout) || tb || !layout.roads.segments.length) return
    const origin = layout.origin
    const ctrl = new AbortController()
    void fetchTileMap(origin, undefined, ctrl.signal)
      .then(({ roads: _roads, ...m }) => tileRoads.setBuildings({ origin, ...m }))
      .catch(() => {})
    return () => ctrl.abort()
  }, [roadsFrom, tb, layout.origin.lat, layout.origin.lng])

  const baseKey = inputKey(simLayout, scenario)
  const base = sim.state.status === 'done' && sim.state.inputKey === baseKey ? sim.state.result : null
  // A fix that was checked in full in the Fix it step goes into the plan too.
  const tested =
    fixit.search.status === 'done' && fixit.check?.status === 'done'
      ? { fix: fixit.search.fixes[fixit.check.index].fix, after: fixit.check.result.metrics }
      : undefined
  const planKey = JSON.stringify([baseKey, language, tested?.fix.description ?? ''])
  const event = useEventPlan(simLayout, scenario, base, tested?.fix)
  const [focus, setFocus] = useState<{ p: Vec2; n: number } | null>(null)
  const traffic = useTrafficPlan(simLayout, scenario, base, step === 'plan' && view === 'traffic')
  const safety = plan.state.status === 'done' && plan.state.key === planKey ? plan.state.plan : null
  // A stagger-arrivals fix (A19) carries its own scenario: its arrival slots go to the plan screen and to /api/advise.
  const checkedFix =
    fixit.search.status === 'done' && fixit.check?.status === 'done' ? fixit.search.fixes[fixit.check.index] : undefined
  const staggerScenario = checkedFix?.fix.kind === 'stagger-arrivals' ? checkedFix.scenario : undefined
  // Slots cover the stagger fix's window when one is checked, otherwise the event's own arrival window.
  const slotScenario = staggerScenario ?? scenario
  // A back-test demo (C16) rebuilds a past disaster: no guests to invite, so no slots, guest message or WhatsApp share.
  const backtestDemo = typeof roadsFrom === 'object' && findDemo(roadsFrom.demo)?.backtest ? roadsFrom.demo : null
  const slots: ArrivalSlot[] =
    !backtestDemo && !isExitRun(slotScenario) && expectedPeople(slotScenario) <= GUEST_LIST_MAX ? arrivalSlots(layout, slotScenario) : []

  function openDemo(
    demo: Layout,
    demoScenario: Scenario = pushkarDemoScenario,
    madeUp = false,
    note?: string,
    roads: RoadsFrom = 'tiles',
    found?: Around,
  ) {
    fixit.reset()
    setRoadsFrom(roads)
    editor.replaceLayout(demo)
    setPlanView(madeUp)
    setPlanNote(note)
    setScenario(demoScenario)
    setStep('plan')
    setView('plan')
    // A shared plan of a place of someone's own may still need its entrance (B37): ask, do not run.
    const own = roads === 'tiles' && !isExample(demo)
    if (own && entranceQuestion(demo)) {
      tileRoads.setBuildings(found ? { origin: demo.origin, ...found } : null)
      setStep('place')
      return
    }
    // Demos keep their drawn layouts; a plan link of a place from the map brings that place's buildings (B30).
    tileRoads.setBuildings(found ? { origin: demo.origin, ...found } : null)
    sim.run(own ? simFor(demo, found ?? null, true) : demoRun(demo), demoScenario)
  }

  // /plan?demo=<id> from the /demos page (B13) and the front page (B18): open that demo and run it. The URL is cleared first,
  // so a reload (or StrictMode's second effect run) does not open it twice.
  useEffect(() => {
    const demo = findDemo(new URLSearchParams(location.search).get('demo'))
    if (!demo) return
    history.replaceState(null, '', '/plan')
    void demo.load().then((l) => openDemo(l, demo.scenario, demo.kind !== 'real', demo.planNote, { demo: demo.id }))
  }, [])

  // /plan#p=<code>, a plan link (B24): open the organiser's plan with its roads and run it. The hash is cleared first.
  function openPlan(p: PlanPayload) {
    const map: Promise<{ roads: RoadNetwork; found?: Around }> =
      p.roads === 'tiles'
        ? fetchTileMap(p.layout.origin).then(({ roads: r, ...found }) => ({ roads: r, found }))
        : (findDemo(p.roads.demo)?.load().then((l) => ({ roads: l.roads })) ?? Promise.reject())
    void map
      .catch(() => ({ roads: { nodes: [], segments: [] } as RoadNetwork, found: undefined }))
      .then(({ roads: r, found }) => {
        setLinkDate(p.date ?? '')
        const demo = p.roads !== 'tiles' ? findDemo(p.roads.demo) : undefined
        openDemo(withRoads({ ...p.layout, roads: r }, r), normalizeScenario(p.scenario), !!p.planView, demo?.planNote, p.roads, found)
      })
  }
  useEffect(() => {
    const code = codeFromHash(location.hash)
    if (!code) return
    history.replaceState(null, '', '/plan')
    void decodePlan(code).then((p) => p && openPlan(p))
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(ROADS_FROM_KEY, JSON.stringify(roadsFrom))
    } catch {
      // storage blocked: fine
    }
  }, [roadsFrom])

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
        const onPlan = step === 'plan'
        if (step === 'plan' && view === 'safer' && base && search.status === 'done' && check?.status === 'done') {
          const chosen = search.fixes[check.index]
          return (
            <Compare
              plain={planView}
              startClock={scenario.startClock}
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
          <MapView origin={layout.origin} walkArea={layout.walkArea} plain={planView} note={planNote} onShowRealMap={() => setPlanView(false)}>
            <PlanOverlayLayer overlay={planImage} visible={step === 'place'} />
            <EditorLayer editor={editor} active={step === 'place'} onTap={entranceFor ? tapEntrance : undefined} />
            <MapGrab />
            <SpawnTags layout={layout} />
            {/* Traffic has its own key in the panel; the layout key would cover the roads. */}
            {!(onPlan && view === 'traffic') && (
              <MapLegend
                layout={layout}
                running={sim.state.status === 'done' && onPlan && (view === 'crowd' || view === 'safer')}
                plan={onPlan && view === 'plan' && !!event.plan}
              />
            )}
            {sim.state.status === 'done' && onPlan && (view === 'crowd' || view === 'safer') && <Playback result={sim.state.result} layout={layout} startClock={scenario.startClock} />}
            {onPlan && view === 'plan' && event.plan && (
              <EventPlanLayer
                plan={event.plan}
                layout={layout}
                risk={
                  base && crushWindow(event.plan.timeline)
                    ? { p: base.metrics.peakDensityAt, label: crushWindow(event.plan.timeline)?.crush ? 'Crush risk' : 'Crowded' }
                    : undefined
                }
              />
            )}
            {onPlan && view === 'traffic' && traffic.plan && <TrafficLayer plan={traffic.plan} layout={layout} />}
            {onPlan && view === 'plan' && <MapFocus to={focus} layout={layout} />}
            {onPlan && view === 'plan' && !event.plan && plan.state.status === 'done' && (
              <VolunteerPins spots={plan.state.plan.volunteerSpots} origin={layout.origin} />
            )}
          </MapView>
        )
      }}
      panel={(step) => {
        if (step === 'place')
          return (
            <>
              {isExample(layout) && (
                <p className="small">
                  <strong>This is our example, a temple in Pushkar.</strong> Search for your own place to start with an empty map.
                </p>
              )}
              <PlaceSearch
                onPick={(p) => {
                  const next = placeAt(layout, p)
                  const lost = layout.elements.length > 0 && next.elements.length === 0 && !isExample(layout)
                  if (lost && !window.confirm(`Start a new place? What you drew for ${layout.name} will be removed.`)) return
                  setPlanView(false)
                  setPlanNote(undefined)
                  setRoadsFrom('tiles')
                  fixit.reset()
                  editor.replaceLayout(next)
                  // A new place is a new plan: people switch to free gates (A36), even if a demo was open before.
                  setScenario((s) => ({ ...s, spreadToFreeGates: true }))
                  void tileRoads.load(next.origin)
                }}
              />
              {tileRoadsLine(tileRoads.state) && <p className="muted small">{tileRoadsLine(tileRoads.state)}</p>}
              {mapBuildings && mapBuildings.length > 0 && (
                <label className="buildings-switch small">
                  <input type="checkbox" checked={buildingsOn} onChange={(e) => setBuildingsOn(e.target.checked)} />
                  <span>
                    Buildings on the map block walking ({blocked.toLocaleString('en-IN')} {blocked === 1 ? 'building' : 'buildings'}). Switch off
                    for open ground floors or passages the map does not know.
                  </span>
                </label>
              )}
              {around?.walkways && around.walkways.length > 0 && (
                <label className="buildings-switch small">
                  <input type="checkbox" checked={pathsOn} onChange={(e) => setPathsOn(e.target.checked)} />
                  <span>
                    People keep to roads and paths, and wait on open ground when those are full. Switch off if the map misses the paths
                    people use here.
                  </span>
                </label>
              )}
              <ExampleButton onLoad={(l) => openDemo(l, undefined, false, undefined, { demo: 'pushkar' })} />
              <h3 className="plan-section">Draw the place</h3>
              <DrawingWarnings layout={layout} />
              {ownPlace && (
                <Entrances
                  key={`${layout.origin.lat},${layout.origin.lng}`}
                  layout={layout}
                  buildings={buildingsOn ? mapBuildings : null}
                  adding={entranceFor}
                  note={entranceNote}
                  onAdding={(id) => {
                    if (id) editor.setTool(null)
                    setEntranceNote('')
                    setEntranceFor(id)
                  }}
                  onLayout={editor.replaceLayout}
                />
              )}
              <EditorPanel editor={editor} />
              <PlanOverlayPanel overlay={planImage} editor={editor} />
              <SketchUpload shapeCount={layout.elements.length} onLoad={(elements) => editor.replaceLayout({ ...layout, elements })} />
            </>
          )
        if (step === 'event')
          return (
            <>
              <ScenarioPanel scenario={scenario} onChange={setScenario} />
              <Assumptions layout={layout} scenario={scenario} onScenario={setScenario} onElement={editor.update} />
            </>
          )
        const runPanel = (
          <RunPanel
            layout={simLayout}
            scenario={scenario}
            sim={sim.state}
            question={question}
            onAnswer={() => setStep('place')}
            onRun={() => sim.run(simLayout, normalizeScenario(scenario))}
            onCancel={sim.cancel}
          />
        )
        return (
          <>
            <div className="row view-tabs" role="group" aria-label="Your plan">
              {PLAN_VIEWS.map((v) => (
                <button
                  type="button"
                  key={v.id}
                  className={view === v.id ? 'tool tool-on' : 'tool'}
                  aria-pressed={view === v.id}
                  onClick={() => setView(v.id)}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <DrawingWarnings layout={layout} />
            {(view === 'crowd' || (view === 'safer' && question)) && runPanel}
            {view === 'safer' && !question && (
              <FixPanel
                layout={simLayout}
                scenario={scenario}
                sim={sim.state}
                fixit={fixit}
                onRunBaseline={() => sim.run(simLayout, normalizeScenario(scenario))}
                onUse={(fixed, changed) => {
                  fixit.reset()
                  // A fix found on the simulation layout carries the map's buildings: the editor gets the user's own layout back.
                  const own = withoutBuildings(fixed)
                  editor.replaceLayout(own)
                  if (changed) setScenario(changed)
                  setView('plan')
                  sim.run(simFor(own), normalizeScenario(changed ?? scenario))
                }}
              />
            )}
            {view === 'traffic' && !base && runPanel}
            {view === 'traffic' && base && (
              <TrafficPanel
                plan={traffic.plan}
                mock={traffic.mock}
                searching={traffic.searching}
                failed={traffic.failed}
                layout={layout}
                scenario={scenario}
                result={base}
                aiAdvisory={safety?.trafficAdvisory}
              />
            )}
            {view === 'plan' && !base && runPanel}
            {view === 'plan' && base && (
              <>
                {backtestDemo && <BacktestBox demoId={backtestDemo} />}
                {event.plan && base && (
                  <EventPlanPanel
                    plan={event.plan}
                    mock={event.mock}
                    checking={event.checking}
                    stopped={event.stopped}
                    layout={simLayout}
                    scenario={scenario}
                    peakAt={base.metrics.peakDensityAt}
                    metrics={base.metrics}
                    onEditAssumptions={() => setStep('event')}
                    onFocus={(p) => {
                      setFocus((f) => ({ p, n: (f?.n ?? 0) + 1 }))
                      // Stacked on phones, the map is above the list: bring it back into view.
                      if (window.matchMedia('(max-width: 720px)').matches) window.scrollTo({ top: 0 })
                    }}
                    onMakeSafer={() => setView('safer')}
                    onWatch={() => setView('crowd')}
                  />
                )}
                {event.plan && base && (
                  <PrintPack
                    key={linkDate}
                    backtest={!!backtestDemo}
                    roadsFrom={roadsFrom}
                    initialDate={linkDate}
                    onOpenPlan={openPlan}
                    annexureExtra={{
                      ambulance: base.ambulance,
                      ...(checkedFix && tested
                        ? {
                            tested: {
                              description: checkedFix.fix.description,
                              after: tested.after,
                              safer: passesSaferRule(
                                fixVerdict(base.metrics, tested.after, undefined, checkedFix.scenario ? checkedFix.scenario.arrivalEndMin - scenario.arrivalEndMin : 0),
                              ),
                            },
                          }
                        : {}),
                    }}
                    plan={event.plan}
                    mock={event.mock}
                    checking={event.checking}
                    layout={layout}
                    scenario={scenario}
                    peakAt={base.metrics.peakDensityAt}
                    realMap={!planView}
                    safety={safety}
                    metrics={base.metrics}
                    language={language}
                    traffic={
                      SHOW_TRAFFIC && traffic.plan
                        ? {
                            plan: traffic.plan,
                            mock: traffic.mock,
                            text: safety?.trafficAdvisory || trafficAdvisory(traffic.plan, layout, scenario),
                          }
                        : undefined
                    }
                  />
                )}
                <SlotsPanel slots={slots} layout={layout} scenario={slotScenario} messages={safety?.slotMessages} />
                {event.plan && (
                  <h3 className="plan-section" id="safety-plan">
                    Safety plan text
                  </h3>
                )}
                <PlanPanel
                  ready={!!base}
                  running={sim.state.status === 'running'}
                  state={plan.state}
                  stale={plan.state.status === 'done' && plan.state.key !== planKey}
                  language={language}
                  onLanguage={setLanguage}
                  onRunFirst={() => sim.run(simLayout, normalizeScenario(scenario))}
                  onAsk={() =>
                    base &&
                    plan.ask(
                      {
                        ...adviseRequest(layout, normalizeScenario(scenario), base.metrics, language, tested),
                        ...(event.plan && !event.mock ? { eventPlan: event.plan } : {}),
                        ...(traffic.plan && !traffic.mock ? { trafficPlan: traffic.plan } : {}),
                        ...(slots.length ? { slots } : {}),
                      },
                      planKey,
                    )
                  }
                />
              </>
            )}
          </>
        )
      }}
    />
  )
}
