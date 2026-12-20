"""Use a learned party-size profile on disjoint VLIW pools and solo runs."""
from collections import defaultdict
from datetime import datetime
from itertools import combinations
from math import comb, isclose
from statistics import mean
import csv
import gzip
import json
import os
from pathlib import Path
import subprocess
import sys

from relay import histories, best, require, ROOT, STARTER, TRAIN, TEST

TASK = {'family': 'vliw', 'metric': 'cycles', 'direction': 'min', 'unit': 'release-usd'}
SOLO_STUDY = 'exp_c505e5c7b463e2b9767233de'


def cohort(events, names, cap):
    return {**TASK, 'starter': STARTER, 'runs': [
        {'id': k.lower(), 'until': cap,
         'curve': [list(row) for row in events[k] if row[0] <= cap and row[2] is not None]}
        for k in names]}


def questions(budget, seconds, target):
    return [{**TASK, 'target': target, 'budget': budget, 'deadline': wall,
             'widths': [1, 2, 4], 'priority': priority}
            for wall in (seconds, None) for priority in ('hit', 'mean')]


def iso(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))


def solo_cohorts(source):
    with (source / 'runs.csv').open() as f:
        index = {r['uid']: r for r in csv.DictReader(f)
                 if r['study_id'] == SOLO_STUDY and r['model'] == 'claude-opus-5-5'
                 and r['topology'] == 'solo_continuous' and r['benchmark'] == 'vliw'}
    require(len(index) == 32, 'Solo cohort')
    labels = {k: f'attempt-{n:02}' for n, k in enumerate(sorted(index))}
    events = defaultdict(list)
    offsets = defaultdict(list)
    with gzip.open(source / 'evaluations.jsonl.gz') as f:
        for e in map(json.loads, f):
            if e['uid'] in index:
                # In this ScoreBench cohort the unified elapsed field includes
                # about 150 days before agent start. The two UTC stamps agree
                # with the raw agent start and the ordering of the checkpoints.
                run, key = index[e['uid']], labels[e['uid']]
                stamp = iso(e['timestamp'])
                secs = (stamp - iso(run['started_at'])).total_seconds()
                require(secs >= 0 and stamp <= iso(run['updated_at']), 'Invalid solo timestamp')
                offsets[key].append(e['wall_seconds'] - secs)
                events[key].append((e['cumulative_cost_usd'], secs, e['score'] if e['is_valid'] else None))
    for key, rows in events.items():
        require(max(offsets[key]) - min(offsets[key]) < 0.1, 'Clock difference varies within run')
        require(rows[-1][0] > 16 and all(x[0] <= y[0] and x[1] <= y[1] for x, y in zip(rows, rows[1:])),
                'Unobserved or unordered solo checkpoints')
    for condition in ('v1', 'v2'):
        group = [labels[k] for k, r in index.items() if r['condition_label'] == condition]
        require(len(group) == 16, 'Condition size')
        clocks = [{'id': k, 'events': len(events[k]), 'firstSeconds': events[k][0][1],
                   'offsetMin': min(offsets[k]), 'offsetMax': max(offsets[k])} for k in group]
        yield condition, cohort(events, group, 16), clocks


def verify(data, plans):
    for q in plans:
        for row in q['rows']:
            values = [best([p for p in run['curve'] if p[0] <= q['budget']/row['width']
                            and (q['deadline'] is None or p[1] <= q['deadline'])]) for run in data['runs']]
            outcomes = [min(x) for x in combinations(values, row['width'])]
            require(isclose(mean(outcomes), row['mean']) and len(outcomes) == row['sets'] and
                    sum(k <= q['target'] for k in outcomes) == row['hitSets'], 'Subset enumeration')
        rank = lambda row: ((-row['hitRate'], row['mean']) if q['priority'] == 'hit'
                            else (row['mean'], -row['hitRate'])) + (row['width'],)
        require(q['choice'] == min(q['rows'], key=rank), 'Selection')


def coverage(data, plans):
    # A valid run returning the unchanged starter and a missing submission
    # have the same score. Count them separately before compressing histories.
    results = []
    for q in plans:
        if q['priority'] != 'hit':
            continue
        for row in q['rows']:
            count = sum(not any(p <= row['share'] and (q['deadline'] is None or t <= q['deadline'])
                                for p, t, _ in run['curve']) for run in data['runs'])
            results.append({'deadline': q['deadline'], 'width': row['width'],
                            'missingRuns': count, 'setsWithNoValid': comb(count, row['width']),
                            'setsOnStarter': comb(row['runs'] - row['improved'], row['width'])})
    return results


def main(source, out):
    os.umask(0o077)
    events = histories(source)
    out.mkdir(mode=0o700, parents=True, exist_ok=False)

    def save(name, data):
        path = out / (name + '.json')
        with path.open('x') as f:
            json.dump(data, f, allow_nan=False)
            f.write('\n')
        return path

    def command(name, verb, *args):
        data = json.loads(subprocess.check_output([ROOT / 'genesis', 'party', verb, *args]))
        save(name, data)
        return data

    training = cohort(events, TRAIN, 80)
    profile = out / 'party.profile.json'
    fit = command('fit', 'train', save('training', training), profile)
    short = save('short', questions(16, 1800, 1000))
    long = save('long', questions(80, 7200, 950))
    forecasts = {}
    for name, path in [('short', short), ('long', long)]:
        plan = command('plan-' + name, 'plan', profile, path)
        require(plan['digest'] == fit['digest'], 'Profile changed')
        verify(training, plan['results'])
        forecasts[path] = plan['results']

    def assess(tag, data, q):
        exam = command('exam-' + tag, 'exam', profile, q, save('runs-' + tag, data))
        require(exam['digest'] == fit['digest'], 'Profile changed')
        require([r['forecast'] for r in exam['results']] == forecasts[q], 'Plans changed after exam')
        results = [r['exam'] for r in exam['results']]
        verify(data, results)
        save('coverage-' + tag, coverage(data, results))

    for condition, group, clocks in solo_cohorts(source):
        save('clocks-' + condition, clocks)
        assess(condition, group, short)
    assess('sl', cohort(events, TEST, 80), long)
    print(out)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('python3 studies/party.py /path/to/unified NEW_OUTPUT_DIR')
    main(Path(sys.argv[1]), Path(sys.argv[2]))
