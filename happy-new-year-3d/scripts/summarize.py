#!/usr/bin/env python3
"""Summarises raw/measure.json and raw/measure-uncapped.json into raw/summary.json and SVG charts."""
import json, os, statistics as st

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSIONS = [("blood", "Blood"), ("js", "JavaScript"), ("python", "Python (Pyodide)")]
COLORS = {"blood": "#c0392b", "js": "#e0b020", "python": "#3b6fb6"}

def med(xs):
    return st.median(xs)

def summarize(path):
    d = json.load(open(path))
    out = {"meta": d["meta"], "versions": {}}
    for key, label in VERSIONS:
        rows = [r[key] for r in d["runs"]]
        s = lambda k: med([x["summary"][k] for x in rows])
        dl = rows[0]["download"]
        out["versions"][key] = {
            "label": label,
            "runs": len(rows),
            "all_ready": all(x["ready"] for x in rows),
            "errors": sum(len(x["errors"]) for x in rows),
            "first_frame_ms": med([x["firstFrameMs"] for x in rows]),
            "first_frame_min_ms": min(x["firstFrameMs"] for x in rows),
            "first_frame_max_ms": max(x["firstFrameMs"] for x in rows),
            "boot_ms": med([x["bootDoneMs"] - x["bootStartMs"] for x in rows]),
            "fps": s("fps_from_count"),
            "frame_interval_median_ms": s("frame_interval_median_ms"),
            "frame_interval_p95_ms": s("frame_interval_p95_ms"),
            "update_per_frame_median_ms": s("update_median_ms"),
            "update_per_frame_mean_ms": s("update_mean_ms"),
            "update_per_frame_p95_ms": s("update_p95_ms"),
            "draw_submit_median_ms": s("draw_median_ms"),
            "draw_submit_mean_ms": s("draw_mean_ms"),
            "batch_update_ms": med([x["batch"]["medianMs"] for x in rows]),
            "batch_update_runs_ms": [x["batch"]["medianMs"] for x in rows],
            "download_bytes": dl["totalBytes"],
            "download_gzip_bytes": dl["totalGzip"],
            "download_files": dl["files"],
            "gl_renderer": rows[0]["gl"]["renderer"],
        }
    return out

def bar_chart(title, items, unit, path, log=False, fmt="{:.3f}"):
    W, H = 640, 300
    left, right, top, bottom = 70, 20, 40, 50
    pw, ph = W - left - right, H - top - bottom
    import math
    vals = [v for _, v, _ in items]
    if log:
        lo = 0
        hi = math.log10(max(vals)) + 0.3
        scale = lambda v: (math.log10(max(v, 1)) - lo) / (hi - lo)
    else:
        hi = max(vals) * 1.15 or 1
        scale = lambda v: v / hi
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">',
             f'<rect width="{W}" height="{H}" fill="white"/>',
             f'<text x="{W/2}" y="24" text-anchor="middle" font-size="16">{title}</text>']
    n = len(items)
    bw = pw / n * 0.55
    for i, (label, v, color) in enumerate(items):
        cx = left + pw * (i + 0.5) / n
        h = ph * scale(v)
        y = top + ph - h
        parts.append(f'<rect x="{cx-bw/2:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{h:.1f}" fill="{color}"/>')
        parts.append(f'<text x="{cx:.1f}" y="{y-6:.1f}" text-anchor="middle" font-size="13">{fmt.format(v)}</text>')
        parts.append(f'<text x="{cx:.1f}" y="{top+ph+20}" text-anchor="middle" font-size="13">{label}</text>')
    parts.append(f'<line x1="{left}" y1="{top+ph}" x2="{left+pw}" y2="{top+ph}" stroke="#333"/>')
    parts.append(f'<text x="{left}" y="{H-8}" font-size="12" fill="#444">{unit}{"; log scale" if log else ""}</text>')
    parts.append("</svg>")
    open(path, "w").write("\n".join(parts))

def main():
    res = {
        "default_vsync": summarize(os.path.join(ROOT, "raw", "measure.json")),
        "uncapped": summarize(os.path.join(ROOT, "raw", "measure-uncapped.json")),
    }
    json.dump(res, open(os.path.join(ROOT, "raw", "summary.json"), "w"), indent=1)
    d = res["default_vsync"]["versions"]
    u = res["uncapped"]["versions"]
    C = os.path.join(ROOT, "charts")
    bar_chart("Scene update per frame, batch timing (median of runs)",
              [(d[k]["label"], d[k]["batch_update_ms"], COLORS[k]) for k, _ in VERSIONS], "milliseconds per update", os.path.join(C, "scene-update-ms.svg"), fmt="{:.3f}")
    bar_chart("Time to first rendered frame (median of runs)",
              [(d[k]["label"], d[k]["first_frame_ms"], COLORS[k]) for k, _ in VERSIONS], "milliseconds", os.path.join(C, "first-frame-ms.svg"), fmt="{:.1f}")
    bar_chart("Download size, uncompressed (files the page loads)",
              [(d[k]["label"], d[k]["download_bytes"], COLORS[k]) for k, _ in VERSIONS], "bytes", os.path.join(C, "download-bytes.svg"), log=True, fmt="{:,.0f}")
    bar_chart("FPS with vsync and frame-rate limit disabled (median of runs)",
              [(u[k]["label"], u[k]["fps"], COLORS[k]) for k, _ in VERSIONS], "frames per second", os.path.join(C, "fps-uncapped.svg"), fmt="{:.1f}")
    for name in ["default_vsync", "uncapped"]:
        print(name)
        for k, _ in VERSIONS:
            v = res[name]["versions"][k]
            print(" ", k, {kk: (round(vv, 4) if isinstance(vv, float) else vv) for kk, vv in v.items() if kk not in ("download_files", "batch_update_runs_ms")})

if __name__ == "__main__":
    main()
