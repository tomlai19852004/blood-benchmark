#!/usr/bin/env python3
"""Draws cross-machine batch scene-update charts from raw/cross-machine-summary.json."""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(os.path.join(ROOT, "raw", "cross-machine-summary.json")))
GROUPS = [
    ("linux_capped", "Linux Xeon", "capped, 7 runs"),
    ("linux_uncapped", "Linux Xeon", "uncapped, 5 runs"),
    ("windows_capped", "Windows Ryzen 5 6600H", "capped, 7 runs*"),
    ("windows_uncapped", "Windows Ryzen 5 6600H", "uncapped, 5 runs"),
    ("mac_capped", "MacBook Pro M2 Pro", "capped, 7 runs"),
    ("mac_uncapped", "MacBook Pro M2 Pro", "uncapped, 5 runs"),
]
COLORS = {"blood": "#c0392b", "js": "#e0b020", "python": "#3b6fb6"}
LABELS = {"blood": "Blood (WASM)", "js": "JavaScript", "python": "Python (Pyodide)"}

def chart(path, versions, title, log=False, subtitle=""):
    W, H = 1080, 520
    left, right, top, bottom = 80, 20, 80, 90
    pw, ph = W - left - right, H - top - bottom
    vals = [S[g]["versions"][v]["batch_update_ms"] for g, _, _ in GROUPS for v in versions]
    if log:
        lo, hi = math.log10(0.03), math.log10(10)
        scale = lambda v: (math.log10(v) - lo) / (hi - lo)
        ticks = [0.05, 0.1, 0.5, 1, 5]
    else:
        hi = max(vals) * 1.18
        scale = lambda v: v / hi
        step = 0.02
        ticks = [i * step for i in range(int(hi / step) + 1)]
    p = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">',
         f'<rect width="{W}" height="{H}" fill="white"/>',
         f'<text x="{W/2}" y="30" text-anchor="middle" font-size="20">{title}</text>',
         f'<text x="{W/2}" y="52" text-anchor="middle" font-size="13" fill="#444">{subtitle}</text>']
    for t in ticks:
        y = top + ph - ph * scale(t)
        p.append(f'<line x1="{left}" y1="{y:.1f}" x2="{left+pw}" y2="{y:.1f}" stroke="#e3e3e3"/>')
        p.append(f'<text x="{left-8}" y="{y+4:.1f}" text-anchor="end" font-size="12" fill="#444">{t:g}</text>')
    gw = pw / len(GROUPS)
    n = len(versions)
    bw = gw * 0.7 / n
    for gi, (g, m, mode) in enumerate(GROUPS):
        gx = left + gw * gi
        for vi, v in enumerate(versions):
            val = S[g]["versions"][v]["batch_update_ms"]
            x = gx + gw * 0.15 + bw * vi
            h = ph * scale(val)
            y = top + ph - h
            p.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw-3:.1f}" height="{h:.1f}" fill="{COLORS[v]}"/>')
            p.append(f'<text x="{x+(bw-3)/2:.1f}" y="{y-5:.1f}" text-anchor="middle" font-size="11">{val:.4f}</text>')
        cx = gx + gw / 2
        p.append(f'<text x="{cx:.1f}" y="{top+ph+22}" text-anchor="middle" font-size="13">{m}</text>')
        p.append(f'<text x="{cx:.1f}" y="{top+ph+40}" text-anchor="middle" font-size="13" fill="#444">{mode}</text>')
        if gi:
            p.append(f'<line x1="{gx:.1f}" y1="{top}" x2="{gx:.1f}" y2="{top+ph+48}" stroke="#eeeeee"/>')
    p.append(f'<line x1="{left}" y1="{top+ph}" x2="{left+pw}" y2="{top+ph}" stroke="#333"/>')
    lx = left
    for v in versions:
        p.append(f'<rect x="{lx}" y="{H-26}" width="14" height="14" fill="{COLORS[v]}"/>')
        p.append(f'<text x="{lx+20}" y="{H-14}" font-size="13">{LABELS[v]}</text>')
        lx += 170
    p.append(f'<text x="{W-right}" y="{H-14}" text-anchor="end" font-size="12" fill="#444">milliseconds per update, median across runs{"; log scale" if log else ""}. *Windows capped from console log.</text>')
    p.append("</svg>")
    open(path, "w").write("\n".join(p) + "\n")

C = os.path.join(ROOT, "charts")
chart(os.path.join(C, "batch-update-three-machines-blood-vs-js.svg"), ["blood", "js"],
      "Batch scene update: Blood vs JavaScript on three machines",
      subtitle="Lower is faster. Ratio of JavaScript to Blood: Linux 2.25x capped / 2.26x uncapped, Windows 1.85x / 1.86x, Mac 1.06x / 1.16x")
chart(os.path.join(C, "batch-update-three-machines-all.svg"), ["blood", "js", "python"],
      "Batch scene update: Blood vs JavaScript vs Python on three machines", log=True,
      subtitle="Lower is faster. Python runs in the browser through Pyodide")
print("ok")
