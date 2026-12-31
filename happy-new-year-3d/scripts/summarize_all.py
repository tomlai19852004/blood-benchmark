#!/usr/bin/env python3
"""Recomputes the cross-machine medians from the raw files in ../raw.

JSON runs (Linux capped/uncapped, Mac capped/uncapped, Windows uncapped) are
summarised the same way as scripts/summarize.py: the median across runs of each
run's value. The Windows capped run wrote no JSON, so its per-round values are
parsed from raw/windows-capped-7runs-console-log.txt, which prints each value
rounded (first frame 1 decimal, fps 2, frame and update 2-3, batch 4).

Writes raw/cross-machine-summary.json.
"""
import json, os, re, statistics as st

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw")
VERSIONS = ["blood", "js", "python"]

def summarize_json(path):
    d = json.load(open(path))
    out = {"source": os.path.relpath(path, ROOT), "meta": d["meta"], "versions": {}}
    for k in VERSIONS:
        rows = [r[k] for r in d["runs"]]
        s = lambda key: st.median([x["summary"][key] for x in rows])
        out["versions"][k] = {
            "runs": len(rows),
            "errors": sum(len(x["errors"]) for x in rows),
            "all_ready": all(x["ready"] for x in rows),
            "gl_renderer": rows[0]["gl"]["renderer"],
            "first_frame_ms": st.median([x["firstFrameMs"] for x in rows]),
            "fps": s("fps_from_count"),
            "frame_interval_median_ms": s("frame_interval_median_ms"),
            "frame_interval_p95_ms": s("frame_interval_p95_ms"),
            "update_per_frame_median_ms": s("update_median_ms"),
            "draw_submit_mean_ms": s("draw_mean_ms"),
            "batch_update_ms": st.median([x["batch"]["medianMs"] for x in rows]),
            "batch_update_runs_ms": [x["batch"]["medianMs"] for x in rows],
            "first_frame_runs_ms": [x["firstFrameMs"] for x in rows],
            "fps_runs": [x["summary"]["fps_from_count"] for x in rows],
            "download_bytes": rows[0]["download"]["totalBytes"],
            "download_gzip_bytes": rows[0]["download"]["totalGzip"],
        }
    return out

LINE = re.compile(r"run (\d+) (blood|js|python): first ([\d.]+) ms, fps ([\d.]+), frame ([\d.]+) ms, update/frame ([\d.]+) ms, batch update ([\d.]+) ms, bytes (\d+)")

def summarize_log(path):
    rows = {k: [] for k in VERSIONS}
    for m in LINE.finditer(open(path).read()):
        run, v, first, fps, frame, upd, batch, b = m.groups()
        rows[v].append(dict(run=int(run), first=float(first), fps=float(fps), frame=float(frame), upd=float(upd), batch=float(batch), bytes=int(b)))
    out = {"source": os.path.relpath(path, ROOT), "note": "parsed from console log; no JSON was written for this run", "versions": {}}
    for k in VERSIONS:
        rs = sorted(rows[k], key=lambda x: x["run"])
        out["versions"][k] = {
            "runs": len(rs),
            "first_frame_ms": st.median([x["first"] for x in rs]),
            "fps": st.median([x["fps"] for x in rs]),
            "frame_interval_median_ms": st.median([x["frame"] for x in rs]),
            "update_per_frame_median_ms": st.median([x["upd"] for x in rs]),
            "batch_update_ms": st.median([x["batch"] for x in rs]),
            "batch_update_runs_ms": [x["batch"] for x in rs],
            "first_frame_runs_ms": [x["first"] for x in rs],
            "fps_runs": [x["fps"] for x in rs],
            "download_bytes": rs[0]["bytes"],
        }
    return out

def main():
    res = {
        "linux_capped": summarize_json(os.path.join(RAW, "linux-capped-7runs.json")),
        "linux_uncapped": summarize_json(os.path.join(RAW, "linux-uncapped-5runs.json")),
        "windows_capped": summarize_log(os.path.join(RAW, "windows-capped-7runs-console-log.txt")),
        "windows_uncapped": summarize_json(os.path.join(RAW, "windows-uncapped-5runs.json")),
        "mac_capped": summarize_json(os.path.join(RAW, "mac-capped-7runs.json")),
        "mac_uncapped": summarize_json(os.path.join(RAW, "mac-uncapped-5runs.json")),
    }
    for name, r in res.items():
        v = r["versions"]
        r["js_batch_over_blood_batch"] = v["js"]["batch_update_ms"] / v["blood"]["batch_update_ms"]
        r["python_batch_over_blood_batch"] = v["python"]["batch_update_ms"] / v["blood"]["batch_update_ms"]
        r["python_batch_over_js_batch"] = v["python"]["batch_update_ms"] / v["js"]["batch_update_ms"]
    json.dump(res, open(os.path.join(RAW, "cross-machine-summary.json"), "w"), indent=1)
    for name, r in res.items():
        print(name, "JS/Blood batch %.3f" % r["js_batch_over_blood_batch"], "Python/Blood %.2f" % r["python_batch_over_blood_batch"])
        for k in VERSIONS:
            x = r["versions"][k]
            print("  %-6s first %8.2f fps %8.3f frame %6.2f upd %.3f batch %.4f" % (k, x["first_frame_ms"], x["fps"], x["frame_interval_median_ms"], x["update_per_frame_median_ms"], x["batch_update_ms"]))

if __name__ == "__main__":
    main()
