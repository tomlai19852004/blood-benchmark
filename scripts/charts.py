#!/usr/bin/env python3
"""SVG charts from raw/summary.json: website claim vs measured ratio, and measured times."""
import json, html, os
E = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # repository root
rows = json.load(open(f"{E}/raw/summary.json"))
colors = {"holds": "#2e8b57", "smaller": "#e0a020", "fails": "#c0392b"}

def bars(path, title, items, log=False, unit="x"):
    import math
    W, left, right, top, rh = 980, 250, 120, 70, 30
    H = top + rh * len(items) + 50
    vals = [v for it in items for v in (it[1], it[2])]
    vmax = max(vals) * 1.15
    def x(v):
        if log:
            return left + (math.log(max(v, 0.5)) - math.log(0.5)) / (math.log(vmax) - math.log(0.5)) * (W - left - right)
        return left + v / vmax * (W - left - right)
    s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="sans-serif" font-size="12">',
         f'<rect width="{W}" height="{H}" fill="white"/>',
         f'<text x="{left}" y="30" font-size="17" font-weight="bold">{html.escape(title)}</text>',
         f'<rect x="{left}" y="42" width="14" height="10" fill="#888"/><text x="{left+18}" y="51">website</text>',
         f'<rect x="{left+90}" y="42" width="14" height="10" fill="#2e8b57"/><text x="{left+108}" y="51">measured (green holds, amber smaller, red fails)</text>']
    base = x(1.0) if log else left
    for i, (label, site, meas, verdict) in enumerate(items):
        y = top + i * rh
        s.append(f'<text x="{left-8}" y="{y+17}" text-anchor="end">{html.escape(label)}</text>')
        s.append(f'<rect x="{min(base, x(site))}" y="{y+2}" width="{abs(x(site)-base)}" height="11" fill="#888"/>')
        s.append(f'<text x="{x(site)+4}" y="{y+11}" fill="#444">{site:.2f}{unit}</text>')
        s.append(f'<rect x="{min(base, x(meas))}" y="{y+14}" width="{abs(x(meas)-base)}" height="11" fill="{colors[verdict]}"/>')
        s.append(f'<text x="{x(meas)+4}" y="{y+24}" fill="#222">{meas:.2f}{unit}</text>')
    s.append(f'<line x1="{base}" y1="{top-4}" x2="{base}" y2="{top + rh*len(items)}" stroke="#333"/>')
    if log:
        s.append(f'<text x="{base}" y="{top + rh*len(items) + 16}" text-anchor="middle" fill="#333">1.0x</text>')
    s.append('</svg>')
    open(path, "w").write("\n".join(s))

speed = [r for r in rows if r["tab"] != "size"]
bars(f"{E}/charts/speedup_website_vs_measured.svg", "Blood website speed claims vs measured (rival time / Blood time)",
     [(f"{r['tab']}: {r['row']}", r["website_claim_x"], r["speedup_x"], r["verdict"]) for r in speed], log=True)
size = [r for r in rows if r["tab"] == "size"]
bars(f"{E}/charts/size_website_vs_measured.svg", "WebAssembly gzip size: Rust / Blood, website vs measured",
     [(r["row"], r["website_claim_x"], r["speedup_x"], r["verdict"]) for r in size])

# measured times chart (linear per row is not comparable across rows; show speed rows as times with labels)
W, left, top, rh = 980, 250, 60, 34
H = top + rh * len(speed) + 30
s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" font-family="sans-serif" font-size="12">', f'<rect width="{W}" height="{H}" fill="white"/>',
     f'<text x="{left}" y="30" font-size="17" font-weight="bold">Measured median time per website unit: Blood vs rival</text>']
for i, r in enumerate(speed):
    y = top + i * rh
    m = max(r["blood_ms"], r["rival_ms"])
    scale = (W - left - 200) / m
    s.append(f'<text x="{left-8}" y="{y+18}" text-anchor="end">{html.escape(r["tab"] + ": " + r["row"])}</text>')
    s.append(f'<rect x="{left}" y="{y+2}" width="{r["blood_ms"]*scale}" height="12" fill="#c0392b"/>')
    s.append(f'<text x="{left + r["blood_ms"]*scale + 4}" y="{y+12}">Blood {r["blood_ms"]} ms</text>')
    s.append(f'<rect x="{left}" y="{y+16}" width="{r["rival_ms"]*scale}" height="12" fill="#3b6fb6"/>')
    s.append(f'<text x="{left + r["rival_ms"]*scale + 4}" y="{y+26}">{html.escape(r["rival_candidate"])} {r["rival_ms"]} ms</text>')
s.append('</svg>')
open(f"{E}/charts/measured_times.svg", "w").write("\n".join(s))
print("ok")
