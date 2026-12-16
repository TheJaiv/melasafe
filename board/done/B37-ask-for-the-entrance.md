# B37 Ask where the entrance is; people go in only through it

- Lane: C (lane B's files, agreed here, because lane B has B36), after A37 and once the C18 runs are started, before A35. An exception to the freeze (DECISIONS 21:40).
- Depends on: B30 (buildings), B26 (/check)
- Files: src/app/tileBuildings.ts (the rule for a building with a target on it), a new src/app/entrances.ts and test, src/App.tsx (the one simulation layout), src/app/SimpleFlow.tsx and the /check steps, src/app/editor (the target and gate fields), src/shared/types.ts (one optional field)
- Owner: Jaiv (lane C agent)
- Started: Sat 21:44

## Goal

Jaiv, on their own place (Satish Dhawan hostel): "the main arena should have an entry gate / so make that it asks where the gate is and how big and than block the rest and the building they are entering they should only follow the walls and enter from gate they tell / if they dont give thim error or option to tell". Today the place people go to has no walls, so a crowd presses in from every side. And a building that touches the target is skipped whole, so people walk through its other rooms too. In real life a hall or a hostel has walls and one or two gates, and the crush forms at the gate.

## Interfaces

- **Walls on the place people go:** at run time, in the same one simulation layout as the buildings, each target's outline becomes a wall, and only its gates open it (the engine already cuts a gate through a wall near it). Gate flow follows its width, as today.
- **The building people enter:** a target that touches a building uses the whole building's outline as its edge (with an Undo). The rest of that building stays blocked, like every other building. People follow its walls round to the gate.
- **Ask for the entrance:** a target without a gate within 2 m of its outline cannot run. Instead of an error, show: "Where do people go in? Tap the edge of [name] where the entrance is." Then ask its width in metres (suggest 3, allow 0.5 to 30), and offer "Add another entrance". The tap snaps the gate onto the outline. /check asks the same thing as its own step, right after "Where do people go".
- **The way out of the question:** "It is open ground: people can walk in from any side" (a lawn, a ghat, a field). It sets `open: true` on the target, and the walls are left off.
- **Run and "Check"** stay disabled until each place people go has an entrance or is open, with the question shown next to the button.
- The plan link, plan file, print pack ("Gate 1, 3 m, on the east side") and "How we got this" carry the entrances and the open choice.
- **The demos keep their numbers:** a demo target that has no gate on its edge today is marked `open: true` in its own layout, so nothing moves. (B36 re-measures Pushkar and Kashi separately.)

## Done when

- [x] a test: with one 3 m gate on the far side of a square target, people reach it by walking round, and nobody enters through another side
- [x] a test: no gate and not open means the run is refused with the question
- [x] a test: a target on a building uses the building's outline, and the rest of the building is blocked
- [x] on live, Satish Dhawan hostel with one gate shows the queue at the gate, not round the whole building (Sun 00:45: 5,000 people in an hour, crush at Entrance 1 only)
- [x] the demos' numbers are unchanged (every frame of 11 demos hashed against the engine before A36: identical)
- [x] `npm run check` passes

## Handoff

(Update every 30 minutes and before stopping: done so far, exact next step, gotchas, wip branch if any.)

## Result

On a place of the user's own, the place people go has walls on its outline, people go in only by the entrances marked on it, and nothing runs until there is one or it is said to be open ground. In the Expert view (Your place, and beside Run) and as a step of /check.

- Checked at Satish Dhawan hostel with the real map: one tap takes the outline of the C-shaped building, the tap on the lawn side makes "Entrance 1 (east side)", 3 m, and all 2,000 people go in there. The buildings beside it stay solid.
- **A bug this showed, fixed in the engine:** inside, people walked straight at their spot, so in an L or C shaped building they pressed into a corner and the run reported a false crush (8 people per m², indoors). In walled places they now walk round the corners. Only places with such walls use it (`LayoutElement.walled`, set at run time).
- The map draws one building as several shapes, one in another (the mess block beside the hostel). The place takes the biggest, and the pieces inside it count as the same building. A building the place only touches stays solid; before, it was skipped whole.
- An entrance goes on a side long enough for it: on a 2 m notch the opening reached round the corner and let people in beside the gate.
- No question when walls the user drew, with gates, already stand round the place.
- Different from the task: demos were not marked `open: true`. The rule applies only to the user's own places (as the buildings of B30 did), so no demo file changed and nothing clashes with B36 or C18.
