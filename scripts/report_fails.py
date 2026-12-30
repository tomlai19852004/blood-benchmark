#!/usr/bin/env python3
"""Print per-pass medians and the Blood/rival ratio for the two failing rows.
Usage: report_fails.py raw/local-fails.json
Divisors are the iteration counts in the receipt commands: citm_catalog 30, JPEG 10."""
import json, sys
d = json.load(open(sys.argv[1]))
rows = {"json_citm_catalog": ("blood-pull-rel", "simdjson-od-reuse", 30, 1.21),
        "images_jpeg_4k": ("blood", "libjpeg-turbo", 10, 1.23)}
for c in d["cases"]:
    if c["id"] not in rows:
        continue
    bn, rn, div, claim = rows[c["id"]]
    k = {x["name"]: x for x in c["candidates"]}
    b = k[bn]["median_ms"] / div
    r = k[rn]["median_ms"] / div
    same = k[bn]["stdout"] == k[rn]["stdout"]
    print(f"{c['id']}: Blood {b:.3f} ms, rival {r:.3f} ms, ratio {r / b:.3f}x (site {claim}x), "
          f"stdout identical: {same}, exit codes {k[bn]['exit_codes']} {k[rn]['exit_codes']}")
    for n, x in k.items():
        print(f"    {n}: process median {x['median_ms']:.3f} ms, per pass {x['median_ms'] / div:.3f} ms")
