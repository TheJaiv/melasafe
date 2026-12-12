import json, sys
REPORTED_DEATHS = {'G1': 1, 'G6': 2, 'G7': 4}
REPORTED_CRUSH = {'G2', 'G6', 'G7', 'G17', 'G18', 'G21'}  # of the mapped gates (2A and 15 are not on our map)
out = {}
for v in ('all-open', 'slow-checks', 'three-open'):
    runs = [json.loads(l) for l in open(f'out-{v}.jsonl')]
    print(f'=== {v}:', [(r['people'], round(r['runSec'])) for r in runs])
    for r in runs:
        m = r['metrics']
        print('  seed', r['seed'], 'people', r['people'], 'peak', round(m['peakDensity'], 1), 'at', (round(m['peakDensityAt']['x']), round(m['peakDensityAt']['y'])), r['peakAtClock'], 'minAboveDanger', round(m['minutesAboveDanger'], 1))
    rows = []
    for gid in [g['id'] for g in runs[0]['gates']]:
        gs = [next(g for g in r['gates'] if g['id'] == gid) for r in runs]
        mins = [g['minutesAtCrush'] for g in gs]
        froms = [g['from'] for g in gs if g['from']]
        rows.append({'gate': gid, 'crushRuns': sum(1 for x in mins if x >= 1), 'runs': len(runs), 'minutes': [min(mins), max(mins)], 'from': min(froms) if froms else None,
                     'reportedDeaths': REPORTED_DEATHS.get(gid, 0) if not gid.startswith('G1') or gid == 'G1' else None, 'reportedCrush': gid in REPORTED_CRUSH})
        rr = rows[-1]
        print(f"  {gid:4} model {rr['crushRuns']}/{rr['runs']} {rr['minutes'][0]:6}-{rr['minutes'][1]:6} min from {rr['from'] or '-':5} | reported crush {'yes' if rr['reportedCrush'] else '-'}")
    print('  elsewhere:', runs[0]['elsewhere'][:4])
    out[v] = rows
json.dump(out, open('summary.json', 'w'), indent=1)
