# happy-new-year-3d

Interactive 3D "HAPPY NEW YEAR" scene written three ways for the browser: Blood compiled to WebAssembly, JavaScript, and Python running in the browser through Pyodide. Measured on three machines: a Linux box (Intel Xeon, SwiftShader), a Windows PC (AMD Ryzen 5 6600H, Radeon Direct3D11) and a MacBook Pro (Apple M2 Pro, Metal).

- Combined findings for all three machines: [findings.md](findings.md)
- Original Linux-only report: [report-linux-only.md](report-linux-only.md)
- Mac instructions: [RUN-ON-MAC.md](RUN-ON-MAC.md)

## How it runs

- **Node.js only serves the files.** `site/server.mjs` is a static file server. The JavaScript scene runs in the browser.
- **Python runs in the browser via Pyodide** 314.0.8, which is included in `site/python/pyodide/`.
- **Blood is compiled to WebAssembly** (`site/blood/scene.wasm`, prebuilt) **and drawn by the shared WebGL2 renderer** (`site/shared/renderer.js`), the same renderer the JavaScript and Python pages use.

## Run it

```sh
cd happy-new-year-3d/site
node server.mjs 8080
```

Then open http://127.0.0.1:8080/ over HTTP, not file://. It links to `/blood/`, `/js/` and `/python/`. Drag to rotate, click to launch a firework.

Rerun the measurements (Node.js 22+, Chrome):

```sh
cd happy-new-year-3d
CHROME="/path/to/chrome" BLOOD="/path/to/blood" node scripts/measure.mjs 7
CHROME="/path/to/chrome" BLOOD="/path/to/blood" node scripts/measure_uncapped.mjs 5
```

Both scripts look up the Blood CLI version at `/home/box/.local/blood-0.0.28/blood` unless `BLOOD` is set. If that path does not exist, the run measures everything and then exits before writing its JSON. The Blood CLI is not needed to run the pages.

Recompute the cross-machine medians and charts:

```sh
python3 scripts/summarize_all.py
python3 scripts/charts_cross_machine.py
```

## Raw results

| Machine and mode | File |
|---|---|
| Linux, capped, 7 runs | `raw/linux-capped-7runs.json` |
| Linux, uncapped, 5 runs | `raw/linux-uncapped-5runs.json` |
| Windows, capped, 7 runs (console log only, no JSON was written) | `raw/windows-capped-7runs-console-log.txt`, transcribed to `raw/windows-capped-7runs-from-console-log.json` |
| Windows, uncapped, 5 runs | `raw/windows-uncapped-5runs.json` (console log: `raw/windows-uncapped-5runs-console-log.txt`) |
| Mac, capped, 7 runs | `raw/mac-capped-7runs.json` |
| Mac, uncapped, 5 runs | `raw/mac-uncapped-5runs.json` |
| Cross-machine medians | `raw/cross-machine-summary.json` |
| Linux state comparison of the three implementations | `raw/linux-state-compare.json` |
| Linux summary from `scripts/summarize.py` | `raw/linux-summary.json` |
| Earlier Linux runs, not used in the findings | `raw/linux-earlier-default-3runs.json`, `raw/linux-earlier-run2-5runs.json` |

## Other folders

- `blood/`: Blood source (`blood/ws/app/main.blood`). Rebuild with `BLOOD=/path/to/blood sh scripts/build_blood.sh` (needs Blood 0.0.28, clang and wasm-ld).
- `site/`: the three pages, shared renderer, server, prebuilt `scene.wasm`, and the Pyodide runtime.
- `scripts/`: measurement, interaction check, state comparison, summaries and charts.
- `screenshots/`: Linux screenshots and `interaction-check.json`.
- `charts/`: Linux charts, plus `batch-update-three-machines-blood-vs-js.svg` and `batch-update-three-machines-all.svg` comparing all three machines.

## Checksums

```sh
shasum -a 256 -c SHA256SUMS
```
