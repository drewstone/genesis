"""Replay the budget decisions in docs/relay.md. Python 3.10+, no network."""
import csv
import gzip
import hashlib
import json
import os
import statistics as st
import subprocess
import sys
from functools import cache
from itertools import combinations
from math import isfinite
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STUDY = '04-v4-scaling-law-opus55'
TRAIN = tuple(f'SS{i:02}' for i in range(1, 21))
TEST = tuple(f'SL{i:02}' for i in range(1, 13))
TEAMS = tuple(f'W04_{i:02}' for i in range(1, 9))
STARTER = 147734
SECONDS = 7200
CAP = 80
PILOT = 10
TARGET = 950
FILES = {
    'evaluations.jsonl.gz': '00c9b99c2d794e63f26b6f0b3bd51256acc1f4acf18189b5829f44d1453ca040',
    'nanoclimb_legs.csv': '387818c1e03ca9f84bf725859b5ebedb22758347b9c300eb18c5539b430ec2a1',
    'runs.csv': '30cf16e812c860e954f634ec85f55463aad5e21a257ab0b07f84ab191a74963e',
}
AXES = ['quality', 'halfway', 'late-gain', 'checks', 'valid', 'share-valid', 'share-bests', 'stale']


def require(test, reason):
    if not test:
        raise ValueError(reason)


def histories(source):
    for filename, digest in FILES.items():
        with (source / filename).open('rb') as stream:
            require(hashlib.sha256(stream.read(8_000_000)).hexdigest() == digest,
                    f'Use the unmodified unified/{filename} from the named experimental release.')
    wanted = TRAIN + TEST + TEAMS
    runs = {}
    with (source / 'runs.csv').open() as f:
        for r in csv.DictReader(f):
            k = r['unit_id']
            if r['study_id'] == STUDY and k in wanted:
                require(r['benchmark'] == 'vliw' and r['model'] == 'claude-opus-5-5' and
                        r['effort'] == 'high' and int(r['workers_k']) == (4 if k in TEAMS else 1), k)
                runs[r['uid']] = k
    require(len(runs) == len(wanted) and set(runs.values()) == set(wanted), 'Pool identities')
    with (source / 'nanoclimb_legs.csv').open() as f:
        starters = {r['pool_id']: float(r['starting_score']) for r in csv.DictReader(f)
                    if r['study_id'] == STUDY and r['leg'] == '1'}
    require(all(starters[k] == STARTER for k in wanted), 'Starting artifacts')
    events = {k: [] for k in wanted}
    with gzip.open(source / 'evaluations.jsonl.gz') as f:
        for e in map(json.loads, f):
            if e['uid'] not in runs:
                continue
            k = runs[e['uid']]
            spent, secs = e['cumulative_cost_usd'], e['wall_seconds']
            require(e['unit_id'] == k and spent >= 0 and secs >= 0, 'Checkpoint')
            score = e['score'] if e['is_valid'] else None
            require(score is None or (isfinite(score) and score > 0), 'Cycles')
            events[k].append((spent, secs, score))
    for k, rows in events.items():
        end = next(i for i, r in enumerate(rows) if r[0] > CAP)
        require(all(a[0] <= b[0] and a[1] <= b[1] for a, b in zip(rows[:end], rows[1:])), k)
        require(all(r[0] > CAP for r in rows[end:]), 'Cost returned below cap.')
        events[k] = rows[:end + 1]
    return events


def best(rows):
    return min([STARTER] + [v for _, _, v in rows if v is not None])


def features(prefix):
    require(all(0 <= p <= PILOT for p, _, _ in prefix), 'Beyond pilot')
    quality = lambda score: 1000 / (1000 + score)
    now = quality(best(prefix))
    halfway = quality(best([r for r in prefix if r[0] <= PILOT / 2]))
    recent, high, wins = 0, STARTER, 0
    for spend, _, score in prefix:
        if score is not None and score < high:
            recent, high, wins = spend, score, wins + 1
    n = len(prefix)
    valid = sum(v is not None for _, _, v in prefix)
    return [now, halfway, min(1, 2 * (now - halfway)), min(n / 24, 1), min(valid / 16, 1),
            valid / max(1, n), wins / max(1, n), (PILOT - recent) / PILOT]


def deck(prefixes, answers=None):
    items = [{'id': k.lower(), 'values': features(v)} for k, v in prefixes.items()]
    pairs = []
    for a, b in combinations(prefixes, 2):
        pair = {'a': a.lower(), 'b': b.lower()}
        if answers is not None:
            diff = answers[a] - answers[b]
            pair['choice'] = 'a' if diff < 0 else 'b' if diff > 0 else 'tie'
        pairs.append(pair)
    return {'domain': 'vliw-ten-to-fifty', 'features': AXES, 'items': items, 'pairs': pairs}


def evaluate(events, preferences):
    @cache
    def score(k, cap, limit=float('inf')):
        return best([r for r in events[k] if r[0] <= cap and r[1] <= limit])

    @cache
    def crossing(k, cap):
        return next(r[1] for r in events[k] if r[0] >= cap)

    def choose(four, size, bounded):
        # An idealized complete pilot costs size units per relay. The time
        # model waits for all observed crossings and charges the boundary gap.
        cap = CAP - 3 * size
        available = SECONDS if bounded else float('inf')
        pilots = {k: score(k, size, available) for k in four}
        original = min(pilots.values())
        wait = max(crossing(k, size) for k in four)
        if wait > available:
            return dict.fromkeys(['uniform', 'leader', 'oracle'] + (['profile'] if size == PILOT else []), [original])
        realized = {}
        for k in four:
            last = max([0] + [t for p, t, _ in events[k] if p <= size])
            realized[k] = min(original, score(k, cap, last + (available - wait)))
        out = {'uniform': list(realized.values()),
               'leader': [v for k, v in realized.items() if pilots[k] == original],
               'oracle': [min(realized.values())]}
        if size == PILOT:
            leaders = [k for k in four if all(k == z or preferences[k, z] >= 0.5 for z in four)]
            require(leaders, 'No pairwise leader')
            out['profile'] = [realized[k] for k in leaders]
        return out

    def summarize(rows):
        return {'units': len(rows), 'mean': st.mean(rows), 'median': st.median(rows),
                'targetShare': st.mean(v <= TARGET for v in rows)}

    def table(limit, size=PILOT, group=TEST):
        rows = [choose(four, size, limit) for four in combinations(group, 4)]
        # Equal weight to every quartet, then every tied choice inside it.
        # Twelve is divisible by all possible tie sizes (1, 2, 3, 4).
        result = {}
        for key in rows[0]:
            draw = [score for r in rows for score in r[key] * (12 // len(r[key]))]
            result[key] = {**summarize(draw), 'units': len(rows)}
        return result

    def metrics(bounded):
        limit = SECONDS if bounded else float('inf')
        fixed = {str(n): summarize([min(score(k, CAP/n, limit) for k in combo)
                                  for combo in combinations(TEST, n)]) for n in (1, 2, 4)}
        teams = summarize([score(k, CAP, limit) for k in TEAMS])
        primary = table(bounded)
        pairs = [choose(f, PILOT, bounded) for f in combinations(TEST, 4)]
        delta = [st.mean(p['leader']) - st.mean(p['profile']) for p in pairs]
        dropped = {}
        for k in TEST:
            t = table(bounded, group=tuple(x for x in TEST if x != k))
            dropped[k] = t['leader']['mean'] - t['profile']['mean']
        return {'fixed': fixed, 'teams': teams, 'continued': primary,
                'profileVsLeader': {'wins': sum(x > 0 for x in delta), 'losses': sum(x < 0 for x in delta),
                                    'savedCycles': st.mean(delta), 'leaveOneOut': dropped},
                'sensitivity': {str(n): table(bounded, n)['leader'] for n in (5, 15)}}

    return {'budget': metrics(False), 'twoHours': metrics(True)}


def main(source, out):
    os.umask(0o077)
    events = histories(source)
    out.mkdir(mode=0o700, parents=True, exist_ok=False)

    def save(name, data):
        path = out / (name + '.json')
        with path.open('x') as f:
            json.dump(data, f, indent=2, allow_nan=False)
            f.write('\n')
        return path

    def command(name, verb, *args):
        log = subprocess.check_output([ROOT / 'genesis', 'taste', verb, *args])
        data = json.loads(log)
        save(name, data)
        return data

    def prefixes(ids):
        return {k: [r for r in events[k] if r[0] <= PILOT] for k in ids}

    train = deck(prefixes(TRAIN), {k: best([r for r in events[k] if r[0] <= 50]) for k in TRAIN})
    unseen = deck(prefixes(TEST))
    profile = out / 'selector.profile.json'
    trained = command('fit', 'train', save('train', train), profile)
    predictions = command('predictions', 'predict', profile, save('pilots', unseen))
    require(trained['digest'] == predictions['digest'], 'Different profiles')
    order = {}
    for p in predictions['predictions']:
        a, b, prob = p['a'].upper(), p['b'].upper(), p['probabilityA']
        order[a, b], order[b, a] = prob, 1 - prob
    require(len(order) == len(TEST) * (len(TEST) - 1), 'Missing predictions')
    results = evaluate(events, order)
    save('result', {'study': STUDY, 'files': FILES, 'profile': trained['digest'],
                    'train': TRAIN, 'test': TEST, 'teams': TEAMS, 'budgetCap': CAP,
                    'pilot': PILOT, 'target': TARGET, 'deadlineSeconds': SECONDS,
                    'liveModelCalls': 0, **results})
    print(out / 'result.json')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('python3 studies/relay.py /path/to/unified NEW_OUTPUT_DIR')
    main(Path(sys.argv[1]), Path(sys.argv[2]))
