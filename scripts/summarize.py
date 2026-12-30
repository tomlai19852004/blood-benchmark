#!/usr/bin/env python3
"""Build the row table from raw/timings-run2.json plus size and parity records."""
import json, csv, os
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repository root
d = json.load(open(f"{E}/raw/timings-run2.json"))
cases = {c["id"]: {x["name"]: x for x in c["candidates"]} for c in d["cases"]}
loads = {c["id"]: (c["load_1m_before"], c["load_1m_after"]) for c in d["cases"]}

# row: tab, label, case, blood candidate, rival candidate, divisor, website claim, website blood, website rival, website unit
rows = [
 ("grep", "50 MB log, regex", "grep_50mb_log_regex", "blood", "ripgrep-14.1.0", 1, 2.37, 36.3, 86.2, "ms"),
 ("grep", "source code, words", "grep_source_code_words", "blood", "ripgrep-14.1.0", 1, 2.09, 34.8, 72.7, "ms"),
 ("grep", "whole folder, count", "grep_whole_folder_count", "blood", "ripgrep-14.1.0", 1, 1.49, 14.1, 21.0, "ms"),
 ("tools", "filter JSON, jq", "tools_filter_json", "blood", "jq-1.7", 1, 15.0, 27.0, 415.2, "ms"),
 ("tools", "filter JSON, jaq", "tools_filter_json", "blood", "jaq-3.2.0", 1, 18.0, 27.0, 497.9, "ms"),
 ("tools", "sum a column, gawk", "tools_sum_column", "blood", "gawk", 1, 4.45, 30.4, 135.3, "ms"),
 ("tools", "sum a column, mawk", "tools_sum_column", "blood", "mawk", 1, 3.08, 30.4, 93.7, "ms"),
 ("JSON", "gsoc", "json_gsoc", "blood-pull-thin", "simdjson-od-reuse", 20, 1.42, 0.88, 1.26, "ms"),
 ("JSON", "canada", "json_canada", "blood-pull-rel", "simdjson-od-reuse", 20, 1.20, 3.31, 3.96, "ms"),
 ("JSON", "citm_catalog", "json_citm_catalog", "blood-pull-rel", "simdjson-od-reuse", 30, 1.21, 0.98, 1.19, "ms"),
 ("zlib", "level 1, +4.3%", "zlib_level_1", "blood", "libdeflate", 1, 1.76, 685.2, 1210.0, "ms"),
 ("zlib", "level 6, -1.1%", "zlib_level_6", "blood", "libdeflate", 1, 1.38, 1830.0, 2520.0, "ms"),
 ("zlib", "level 9, -2.3%", "zlib_level_9", "blood", "libdeflate", 1, 1.35, 3990.0, 5380.0, "ms"),
 ("zlib", "decompress", "zlib_decompress", "blood", "libdeflate", 3, 1.27, 315.3, 401.4, "ms"),
 ("floats", "map coordinates", "floats_map_coordinates", "blood-thin", "fast_float-memchr", 20, 1.40, 1.46, 2.04, "ms"),
 ("floats", "long decimals", "floats_long_decimals", "blood-thin", "fast_float-memchr", 5, 1.59, 37.8, 60.2, "ms"),
 ("images", "JPEG, libjpeg-turbo", "images_jpeg_4k", "blood", "libjpeg-turbo", 10, 1.23, 25.8, 31.6, "ms"),
 ("images", "lossless WebP, libwebp", "images_lossless_webp", "blood", "libwebp", 10, 1.34, 18.4, 24.6, "ms"),
]
out = []
for tab, label, cid, bn, rn, div, claim, wb, wr, unit in rows:
    b = cases[cid][bn]["median_ms"] / div
    r = cases[cid][rn]["median_ms"] / div
    sp = r / b
    if sp <= 1.0:
        verdict = "fails"
    elif sp >= claim:
        verdict = "holds"
    else:
        verdict = "smaller"
    out.append(dict(tab=tab, row=label, blood_candidate=bn, rival_candidate=rn, divisor=div,
                    website_claim_x=claim, website_blood_ms=wb, website_rival_ms=wr,
                    blood_ms=round(b, 3), rival_ms=round(r, 3), speedup_x=round(sp, 3),
                    blood_min_ms=round(cases[cid][bn]["min_ms"] / div, 3), rival_min_ms=round(cases[cid][rn]["min_ms"] / div, 3),
                    verdict=verdict, load_before=loads[cid][0], load_after=loads[cid][1]))

size = [
 ("built for speed", 1.36, 70, 96, 66924, 95483),
 ("built for size", 1.33, 56, 75, 48253, 74732),
 ("then wasm-opt", 1.37, 52, 71, 45298, 71967),
]
for label, claim, wb, wr, b, r in size:
    ratio = r / b
    verdict = "holds" if ratio >= claim else ("smaller" if ratio > 1 else "fails")
    out.append(dict(tab="size", row=label, blood_candidate="blood wasm", rival_candidate="rust wasm", divisor=1,
                    website_claim_x=claim, website_blood_ms=wb, website_rival_ms=wr,
                    blood_ms=b, rival_ms=r, speedup_x=round(ratio, 3), blood_min_ms="", rival_min_ms="",
                    verdict=verdict, load_before="", load_after=""))

with open(f"{E}/raw/summary.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
    w.writeheader()
    w.writerows(out)
json.dump(out, open(f"{E}/raw/summary.json", "w"), indent=1)
for o in out:
    print(f"{o['tab']:7} {o['row']:24} site {o['website_claim_x']:>5}x ({o['website_blood_ms']} / {o['website_rival_ms']})  measured {o['blood_ms']} / {o['rival_ms']}  {o['speedup_x']}x  {o['verdict']}")

# alternative Blood builds / rival variants, for transparency
print("\nalternatives:")
for cid, div in [("json_gsoc", 20), ("json_canada", 20), ("json_citm_catalog", 30)]:
    for bn in ("blood-pull-rel", "blood-pull-thin"):
        for rn in ("simdjson-od-reuse", "simdjson-od"):
            print(cid, bn, rn, round(cases[cid][rn]["median_ms"] / cases[cid][bn]["median_ms"], 3))
for cid in ("floats_map_coordinates", "floats_long_decimals"):
    for bn in ("blood-rel", "blood-thin"):
        for rn in ("fast_float-memchr", "fast_float-stream"):
            print(cid, bn, rn, round(cases[cid][rn]["median_ms"] / cases[cid][bn]["median_ms"], 3))
