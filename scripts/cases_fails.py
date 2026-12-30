#!/usr/bin/env python3
"""Write scripts/cases-fails.json: only the two rows that failed, from scripts/cases.json.
Run scripts/make_cases.py first so the paths point at this checkout."""
import json, os
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cases = json.load(open(os.path.join(E, "scripts", "cases.json")))
sel = [c for c in cases if c["id"] in ("json_citm_catalog", "images_jpeg_4k")]
json.dump(sel, open(os.path.join(E, "scripts", "cases-fails.json"), "w"), indent=1)
print(len(sel), "cases written to scripts/cases-fails.json")
