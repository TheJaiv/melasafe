"""The proof number (tasks C08a, C08): how often each advisor's fix really makes a held-out venue safer.

Run from the repo root with ai/.venv/bin/python:
    ai/eval_fixes.py                     rules and the full search, plus any answers_<source>.jsonl present
    ai/eval_fixes.py --ask gemma-4-31b-it    first ask a hosted model for each held-out venue (costs credits)

Sources:
  full-search       the best fix the simulator found by trying every candidate (C05c): the ceiling
  widen-narrowest   the rule "widen the narrowest gate" (to twice its width)
  widen-busiest     the baseline "always widen a gate": the gate nearest the busiest spot, to twice its width
  <model>           a model's answer to the held-out prompt, from ai/data/answers_<model>.jsonl ({id, text})

Each fix is applied and run by ai/eval_fixes.ts on the current engine. A fix "works" when the score drops;
"clearly works" when it drops by 5% or more (the bar a training row had to pass). Results: ai/results.md.

Seeds (task C22): every venue is run on SEEDS random crowds, the venue's own seed (the one the full search
optimised for) and the next ones, so the numbers do not rest on one lucky crowd. "Works" is the share of
venue-and-seed runs where the score drops, with a 95% interval from resampling venues (bootstrap).
    ai/eval_fixes.py --seeds 5          (default 5; --seeds 1 is the old one-seed test)
"""

import argparse
import json
import math
import os
import random
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "ai" / "data"
HELDOUT = DATA / "heldout.jsonl"
BATCH_IN = DATA / "batch_in.jsonl"
BATCH_OUT = DATA / "batch_out.jsonl"
EVAL_IN = DATA / "eval_in.jsonl"
EVAL_OUT = DATA / "eval_out.jsonl"
RESULTS = ROOT / "ai" / "results.md"
CLEAR = 0.05

RULES = ("full-search", "widen-narrowest", "widen-busiest")
SEEDS = 5
BOOTSTRAP = 2000


def eval_path(base: Path, k: int) -> Path:
    """eval_in.jsonl / eval_out.jsonl for the venue's own seed, eval_in_seed<k>.jsonl for the k-th next one."""
    return base if k == 0 else base.with_name(f"{base.stem}_seed{k}{base.suffix}")


def jsonl(path):
    return [json.loads(l) for l in path.read_text().splitlines() if l.strip()]


def fix_object(text):
    """The complete JSON object after the first '"fix":' in a reply, even if the rest of the reply was cut off."""
    if not isinstance(text, str):
        return None
    at = text.find('"fix"')
    start = text.find("{", at) if at >= 0 else -1
    if start < 0:
        return None
    depth, in_string, escaped = 0, False, False
    for i in range(start, len(text)):
        ch = text[i]
        if in_string:
            escaped = ch == "\\" and not escaped
            if ch == '"' and not escaped:
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start : i + 1])
                except ValueError:
                    return None
    return None


def first_json(text):
    """The first JSON object in a model's reply; if the reply was cut off, just its "fix" object. None if neither."""
    if not isinstance(text, str):
        return None
    body = re.sub(r"^\s*```(?:json)?|```\s*$", "", text.strip())
    start, end = body.find("{"), body.rfind("}")
    if 0 <= start < end:
        try:
            return json.loads(body[start : end + 1])
        except ValueError:
            pass
    fix = fix_object(body)
    return {"fix": fix} if isinstance(fix, dict) else None


def gate_width(g):
    if g.get("width"):
        return float(g["width"])
    p = g.get("points") or []
    return math.hypot(p[-1]["x"] - p[0]["x"], p[-1]["y"] - p[0]["y"]) if len(p) >= 2 else 1.0


def centre(points):
    return {"x": sum(p["x"] for p in points) / len(points), "y": sum(p["y"] for p in points) / len(points)}


def widen(gate):
    w = gate_width(gate)
    return {"kind": "widen-gate", "targetId": gate["id"], "params": {"from": w, "to": 2 * w}, "description": f"Widen {gate.get('label') or gate['id']}"}


def rule_fixes(layout, before):
    gates = [e for e in layout["elements"] if e["kind"] == "gate" and e.get("points")]
    if not gates:
        return None, None
    narrowest = min(gates, key=gate_width)
    at = before.get("peakDensityAt") or {"x": 0, "y": 0}
    busiest = min(gates, key=lambda g: math.hypot(centre(g["points"])["x"] - at["x"], centre(g["points"])["y"] - at["y"]))
    return widen(narrowest), widen(busiest)


def ask(model, rows):
    """Ask a hosted Adaption model for each held-out prompt; writes answers_<model>.jsonl. Costs credits."""
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env")
    from adaption import Adaption

    c = Adaption(timeout=120, max_retries=1)
    out = DATA / f"answers_{model}.jsonl"
    done = {r["id"] for r in jsonl(out)} if out.exists() else set()
    with out.open("a") as f:
        for i, r in enumerate(rows):
            if r["id"] in done:
                continue
            try:
                reply = c.responses.create(model=model, input=r["prompt"], max_output_tokens=800, temperature=0, store=False)
                text, cost = reply.output_text, (reply.usage.cost if reply.usage else None)
            except Exception as e:  # one bad call should not stop the run
                text, cost = f"ERROR {type(e).__name__}", None
            f.write(json.dumps({"id": r["id"], "text": text, "cost_usd": cost}, ensure_ascii=False) + "\n")
            f.flush()
            if (i + 1) % 10 == 0:
                print(f"asked {i + 1} of {len(rows)}", flush=True)


def build_inputs(rows, seeds=1):
    batch_in = {r["id"]: r for r in jsonl(BATCH_IN)}
    batch_out = {r["id"]: r for r in jsonl(BATCH_OUT)}
    answers = {}
    for path in sorted(DATA.glob("answers_*.jsonl")):
        source = path.stem[len("answers_") :]
        answers[source] = {a["id"]: a["text"] for a in jsonl(path)}
    lines = []
    for r in rows:
        src, out = batch_in[r["id"]], batch_out[r["id"]]
        narrowest, busiest = rule_fixes(src["layout"], out["before"])
        proposals = [
            {"source": "full-search", "fix": json.loads(r["completion"])["fix"]},
            {"source": "widen-narrowest", "fix": narrowest},
            {"source": "widen-busiest", "fix": busiest},
        ]
        for source, by_id in answers.items():
            data = first_json(by_id.get(r["id"]))
            proposals.append({"source": source, "fix": data.get("fix") if isinstance(data, dict) else None})
        lines.append({"id": r["id"], "layout": src["layout"], "scenario": src["scenario"], "proposals": proposals})
    for k in range(seeds):
        shifted = [dict(l, scenario=dict(l["scenario"], seed=l["scenario"].get("seed", 0) + k)) for l in lines]
        eval_path(EVAL_IN, k).write_text("".join(json.dumps(l, ensure_ascii=False) + "\n" for l in shifted))
    return list(answers)


def pct(n, d):
    return f"{100 * n / d:.0f}%" if d else "-"


def interval(per_venue, rng):
    """95% interval of the mean of per-venue values, resampling venues (bootstrap)."""
    n = len(per_venue)
    if not n:
        return 0.0, 0.0
    means = sorted(sum(per_venue[rng.randrange(n)] for _ in range(n)) / n for _ in range(BOOTSTRAP))
    return means[int(0.025 * BOOTSTRAP)], means[int(0.975 * BOOTSTRAP) - 1]


def load_outs(seeds):
    """One list of eval outputs per seed, keeping only the venues every seed could run."""
    by_seed = [{o["id"]: o for o in jsonl(eval_path(EVAL_OUT, k)) if "error" not in o} for k in range(seeds) if eval_path(EVAL_OUT, k).exists()]
    common = set.intersection(*(set(b) for b in by_seed)) if by_seed else set()
    errors = sum(1 for o in jsonl(EVAL_OUT) if "error" in o) if EVAL_OUT.exists() else 0
    return [[b[i] for i in sorted(common)] for b in by_seed], errors


def report(rows, models, seeds=1):
    kind_of = {r["id"]: json.loads(r["completion"])["fix"]["kind"] for r in rows}
    outs_by_seed, errors = load_outs(seeds)
    outs = outs_by_seed[0]  # the venue's own seed: the example venues and "first choice" use it
    seeds = len(outs_by_seed)
    sources = list(RULES) + models
    stats = {s: defaultdict(int) for s in sources}
    by_kind = defaultdict(lambda: defaultdict(lambda: [0, 0]))  # kind -> source -> [works, n]
    improvements = defaultdict(list)
    works_of = {s: defaultdict(float) for s in sources}  # source -> venue -> share of seeds where it works
    per_seed = {s: [0] * seeds for s in sources}  # source -> works on each seed
    for k, seed_outs in enumerate(outs_by_seed):
        for o in seed_outs:
            kind = kind_of.get(o["id"], "?")
            for res in o["results"]:
                s = res["source"]
                st = stats[s]
                st["n"] += 1
                st["valid"] += res["valid"]
                works = res["valid"] and res["score"] < o["beforeScore"]
                st["works"] += works
                st["clear"] += res["valid"] and res["improvement"] >= CLEAR
                improvements[s].append(res["improvement"])
                by_kind[kind][s][0] += works
                by_kind[kind][s][1] += 1
                works_of[s][o["id"]] += works / seeds
                per_seed[s][k] += works
    n = len(outs)
    rng = random.Random(0)
    names = {
        "full-search": "Full search (the simulator tries every change; the ceiling)",
        "widen-narrowest": 'Rule: "widen the narrowest gate"',
        "widen-busiest": 'Baseline: "always widen a gate" (the one nearest the busiest spot)',
        "gemma-4-31b-it": "gemma-4-31b-it (hosted on Adaption, not trained by us)",
        "qwen3.5-4b-base": "Qwen3.5-4B, untrained (run on a laptop)",
        "qwen3.5-4b-melasafe": "**Our model:** Qwen3.5-4B trained on the simulator's rows (C07, run on a laptop)",
    }
    lines = [
        "# Proof number: does the advisor's fix make the venue safer?",
        "",
        f"Held-out venues: {n} (10% of the invented events, never used in training){f'; {errors} could not be run' if errors else ''}. "
        f"Each venue is run on {seeds} random crowd{'s' if seeds > 1 else ''} (seeds){': its own seed, which the full search optimised for, and ' + str(seeds - 1) + ' more' if seeds > 1 else ''}, so {n * seeds} runs per advisor.",
        "",
        "## Method, in plain words",
        "",
        "For each held-out venue, each advisor proposes one change. We apply it to the layout, run the crowd and traffic simulator again on the current engine, and compare the risk score with the score before (lower is safer). "
        "A change **works** if the score drops, and **clearly works** if it drops by 5% or more, the bar a training row had to pass. "
        "A model's change is matched to the simulator's own candidate of the same kind and on the same gate, road or wall, so a model is judged on what it chose, not on guessing coordinates; a change with no such candidate is **not valid** and counts as not working.",
        "",
        "",
        f"**Works** is the share of all {n * seeds} runs where the score drops. The 95% interval comes from resampling the venues ({BOOTSTRAP} times), "
        f"so it shows how much the number could move with other venues like these. **On one seed** is the lowest and highest share over the {seeds} seeds taken one at a time.",
        "",
        "| Advisor | Valid | Works (95% interval) | On one seed | Clearly works (5%+) | Average score change |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for s in sources:
        st = stats[s]
        avg = sum(improvements[s]) / len(improvements[s]) if improvements[s] else 0
        lo, hi = interval([works_of[s][o["id"]] for o in outs], rng)
        one = [100 * w / n for w in per_seed[s]] if n else [0]
        lines.append(
            f"| {names.get(s, s)} | {pct(st['valid'], st['n'])} | {pct(st['works'], st['n'])} ({100 * lo:.0f} to {100 * hi:.0f}%) "
            f"| {min(one):.0f} to {max(one):.0f}% | {pct(st['clear'], st['n'])} | {-100 * avg:+.0f}% |"
        )
    lines += [
        "",
        "## Works, by the kind of change the full search found best",
        "",
        f"Over all {seeds} seeds.",
        "",
        "| Best kind (venues) | " + " | ".join(s for s in sources) + " |",
        "| --- | " + " | ".join("---" for _ in sources) + " |",
    ]
    for k in sorted(by_kind, key=lambda k: -by_kind[k]["full-search"][1]):
        cells = [pct(*by_kind[k][s]) for s in sources]
        lines.append(f"| {k} ({by_kind[k]['full-search'][1] // seeds}) | " + " | ".join(cells) + " |")
    # Venue by venue against the baseline: is the difference more than chance? (exact two-sided sign test)
    models_here = [m for m in sources if m not in RULES]
    if models_here:
        best_fix = {r["id"]: json.loads(r["completion"])["fix"] for r in rows}
        lines += [
            "",
            '## Against "always widen a gate", venue by venue',
            "",
            f"A venue counts for one side when that advisor works on more of its {seeds} seeds than the other.",
            "",
            "| Advisor | Works where the baseline does not | Baseline works where it does not | Sign test p (two-sided) | First choice is the full search's best change |",
            "| --- | --- | --- | --- | --- |",
        ]
        for m in models_here:
            better = worse = same_best = 0
            for o in outs:
                res = {r["source"]: r for r in o["results"]}
                a, b = works_of[m][o["id"]], works_of["widen-busiest"][o["id"]]
                better += a > b
                worse += b > a
                f, bf = res[m].get("fix"), best_fix.get(o["id"], {})
                same_best += bool(f) and f["kind"] == bf.get("kind") and f["targetId"] == bf.get("targetId")
            d = better + worse
            pv = min(1.0, 2 * sum(math.comb(d, i) for i in range(min(better, worse) + 1)) / 2**d) if d else 1.0
            lines.append(f"| {names.get(m, m).replace('**', '')} | {better} | {worse} | {pv:.2f} | {pct(same_best, n)} |")
        lines += ["", "A p above 0.05 means the difference from the baseline could be chance on 126 venues."]
    job = json.loads((DATA / "train_job.json").read_text()) if (DATA / "train_job.json").exists() else {}
    if job.get("best_win_rate") is not None:
        lines += [
            "",
            "## AutoScientist's own measure",
            "",
            f"AutoScientist run `{job.get('run_id')}` ({job.get('model')}, {job.get('iterations_completed', 0):g} iterations) reports a best win rate of {job['best_win_rate']:.3f} "
            f"against the untrained model (its target was {job.get('target_win_rate')}): its own judge, comparing whole answers. The table above is the stricter test: does the change make the venue safer in the simulator.",
        ]
    picks = ROOT / "src" / "demos" / "trainedPicks.json"
    made_on = json.loads(picks.read_text()).get("madeOn") if picks.exists() else None
    if made_on:
        lines += ["", f"Demo picks: made on {made_on} with the same adapter, shown on /demos (scripts/trained-picks/run.sh, task C20)."]
    ours = "qwen3.5-4b-melasafe" if "qwen3.5-4b-melasafe" in sources else None
    if ours:
        by_id = {o["id"]: o for o in outs}
        picks = []
        for o in outs:
            res = {r["source"]: r for r in o["results"]}
            mine, gem = res.get(ours), res.get("gemma-4-31b-it")
            kind = kind_of.get(o["id"])
            # One where ours works and gemma does not, one where neither rule works but ours does, one where ours fails.
            if mine and gem and mine["valid"] and mine["score"] < o["beforeScore"] and not (gem["valid"] and gem["score"] < o["beforeScore"]):
                picks.append(("ours works, gemma does not", o["id"]))
                break
        for o in outs:
            res = {r["source"]: r for r in o["results"]}
            if res.get(ours) and res[ours]["valid"] and res[ours]["score"] < o["beforeScore"] and kind_of.get(o["id"]) != "widen-gate" and o["id"] not in [p[1] for p in picks]:
                picks.append(("best change is not a wider gate", o["id"]))
                break
        for o in outs:
            res = {r["source"]: r for r in o["results"]}
            if res.get(ours) and not (res[ours]["valid"] and res[ours]["score"] < o["beforeScore"]) and o["id"] not in [p[1] for p in picks]:
                picks.append(("ours does not help", o["id"]))
                break
        lines += ["", "## Three example venues", "", "On each venue's own seed.", ""]
        for why, vid in picks:
            o = by_id[vid]
            res = {r["source"]: r for r in o["results"]}
            lines.append(f"**{vid}** ({why}; the full search's best change is {kind_of.get(vid)}):")
            for s_ in ("full-search", ours, "gemma-4-31b-it", "widen-busiest"):
                r = res.get(s_)
                if not r:
                    continue
                what = f"{r['fix']['description']}" if r.get("fix") else "no valid change"
                lines.append(f"- {names.get(s_, s_).replace('**', '')}: {what}, score {-100 * r['improvement']:+.0f}%")
            lines.append("")
    lines += [
        "",
        "## Caveat",
        "",
        "Widening a gate is the best change in 65% of the training rows, because the model's gates let fewer people through per metre than lab measurements do (26 to 46% fewer, see /validation). "
        'So "always widen a gate" is a strong baseline here, and an advisor has learned something only if it beats it, especially on the venues where the best change is not a wider gate.',
        "",
    ]
    RESULTS.write_text("\n".join(lines))
    print("\n".join(lines[:20 + len(sources)]))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ask", help="hosted model to ask first, e.g. gemma-4-31b-it (costs credits)")
    ap.add_argument("--limit", type=int, default=0, help="only the first N held-out venues (for a quick check)")
    ap.add_argument("--workers", type=int, default=os.cpu_count() or 4)
    ap.add_argument("--report-only", action="store_true", help="rewrite results.md from the last eval_out*.jsonl, no runs")
    ap.add_argument("--seeds", type=int, default=SEEDS, help=f"random crowds per venue (default {SEEDS})")
    args = ap.parse_args()
    rows = jsonl(HELDOUT)
    if args.limit:
        rows = rows[: args.limit]
    if args.ask:
        ask(args.ask, rows)
    models = build_inputs(rows, args.seeds)
    if args.report_only:
        return report(rows, models, args.seeds)
    for k in range(args.seeds):
        print(f"seed {k + 1} of {args.seeds}", flush=True)
        subprocess.run(["npx", "tsx", "ai/eval_fixes.ts", str(eval_path(EVAL_IN, k)), str(eval_path(EVAL_OUT, k)), str(args.workers)], cwd=ROOT, check=True)
    report(rows, models, args.seeds)


if __name__ == "__main__":
    main()
