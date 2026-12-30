#!/usr/bin/env python3
"""Interleaved wall-clock timer for the blood-lang.org #bench rows.

Each case lists candidates (name, argv). Rounds run candidates in ABBA order
(forward on even rounds, reversed on odd rounds) after warmups. stdout is drained
through a pipe (never /dev/null). Wall time is measured around the whole child
process, as bbench does. Optional taskset pinning per case.
Usage: bench.py CASES.json OUT.json [RUNS] [WARMUP]
"""
import json, os, subprocess, sys, time, statistics, hashlib

cases = json.load(open(sys.argv[1]))
out_path = sys.argv[2]
runs = int(sys.argv[3]) if len(sys.argv) > 3 else 15
warmup = int(sys.argv[4]) if len(sys.argv) > 4 else 3

def run(argv, env, cwd, pin):
    cmd = list(argv)
    if pin is not None:
        cmd = ["taskset", "-c", str(pin)] + cmd
    t0 = time.perf_counter_ns()
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env, cwd=cwd)
    h = hashlib.sha256()
    n = 0
    while True:
        chunk = p.stdout.read(65536)
        if not chunk:
            break
        h.update(chunk)
        n += len(chunk)
    rc = p.wait()
    t1 = time.perf_counter_ns()
    return (t1 - t0) / 1e6, rc, h.hexdigest(), n

results = []
for case in cases:
    env = dict(os.environ)
    env.update(case.get("env", {}))
    cwd = case.get("cwd", ".")
    pin = case.get("pin")
    cands = case["candidates"]
    samples = {c["name"]: [] for c in cands}
    outs = {c["name"]: set() for c in cands}
    rcs = {c["name"]: set() for c in cands}
    load_before = os.getloadavg()[0]
    for r in range(warmup + runs):
        order = cands if r % 2 == 0 else list(reversed(cands))
        for c in order:
            ms, rc, digest, n = run(c["argv"], env, cwd, pin)
            if r >= warmup:
                samples[c["name"]].append(ms)
                outs[c["name"]].add((digest, n))
                rcs[c["name"]].add(rc)
    load_after = os.getloadavg()[0]
    row = {"id": case["id"], "pin": pin, "runs": runs, "warmup": warmup,
           "load_1m_before": load_before, "load_1m_after": load_after, "candidates": []}
    for c in cands:
        s = samples[c["name"]]
        row["candidates"].append({
            "name": c["name"], "argv": c["argv"],
            "median_ms": statistics.median(s), "min_ms": min(s),
            "p25_ms": statistics.quantiles(s, n=4)[0] if len(s) > 1 else s[0],
            "p75_ms": statistics.quantiles(s, n=4)[2] if len(s) > 1 else s[0],
            "samples_ms": s,
            "exit_codes": sorted(rcs[c["name"]]),
            "stdout": [{"sha256": d, "bytes": n} for d, n in sorted(outs[c["name"]])],
        })
    results.append(row)
    summ = "  ".join(f"{c['name']}={c['median_ms']:.3f}ms" for c in row["candidates"])
    print(f"{case['id']}: {summ}  load {load_before:.2f}->{load_after:.2f}", flush=True)

json.dump({"runs": runs, "warmup": warmup, "cases": results}, open(out_path, "w"), indent=1)
