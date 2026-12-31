# 3D Happy New Year: Blood vs JavaScript vs Python in the browser, on three machines

Combined findings from Thursday 31 Dec 2026 (HKT). All numbers below were recomputed from the raw files and console logs in `raw/` with `scripts/summarize_all.py`, which writes `raw/cross-machine-summary.json`. Nothing here was published or deployed.

## Summary

- The same interactive 3D "HAPPY NEW YEAR" scene was written three times: Blood compiled to WebAssembly, browser JavaScript, and Python running in the browser through Pyodide. All three share one WebGL2 renderer.
- The fairest comparison of scene-update cost is the **batch scene update** (see Method). On that metric Blood was faster than JavaScript on every automated run, but the gap depends strongly on the machine:
  - **MacBook Pro (Apple M2 Pro): JavaScript took 1.06x as long as Blood capped, and 1.16x uncapped.**
  - Windows PC (AMD Ryzen 5 6600H): 1.85x capped, 1.86x uncapped.
  - Linux box (Intel Xeon, software rendering): 2.25x capped, 2.26x uncapped.
- Python (Pyodide) took about 54x to 62x as long as Blood per batch update on all three machines.
- Tom also checked the batch timing by hand in the Chrome console on his Mac, and in that manual check **JavaScript was faster than Blood** (Blood 0.1075 ms, JavaScript 0.0792 ms). See "Tom's manual check on the Mac".

## What was built

The same interactive 3D scene, three times. It shows extruded 3D "HAPPY NEW YEAR" lettering (194 voxel cubes) and 3,000 background sparkle particles. Drag to rotate. Click or tap to launch a firework of 400 particles, with up to 12 fireworks alive at once. The canvas is 960 x 600.

All three pages share the same letter geometry (`site/shared/letters.js`), the same WebGL2 renderer and shaders (`site/shared/renderer.js`), and the same page host, input handling, overlay and timers (`site/shared/host.js`). Each language implements only the scene logic: rotation from dragging, particle motion, firework bursts, the 4x4 model matrix, and the particle vertex buffer.

| Version | Scene logic | What the browser loads for the language |
|---|---|---|
| Blood | `blood/ws/app/main.blood`, compiled by Blood 0.0.28 to `wasm32-unknown-unknown` (`site/blood/scene.wasm`) | `scene.wasm` plus a small JS loader, `site/blood/blood.js` |
| JavaScript | `site/js/scene.js`, browser JavaScript | `scene.js` |
| Python | `site/python/scene.py`, run by Pyodide 314.0.8 (CPython 3.14 compiled to WebAssembly) | Pyodide runtime plus `scene.py` and `pyboot.js` |

- **Blood and WebGL.** blood-web was not used. A small JS loader (`site/blood/blood.js`) loads `scene.wasm`. Blood calls one imported host function, `register_buffers`, once at startup so the loader learns where its buffers are. After that, Blood writes the model matrix and particle buffer into wasm memory, and the shared renderer draws them with WebGL2. So Blood computes the scene, and the WebGL calls themselves are made by the shared JS renderer, the same as for the other two versions.
- **Node.js only serves the files.** `site/server.mjs` is a Node.js static file server. The JavaScript scene runs in the browser.
- **Python runs in the browser through Pyodide.** The renderer reads the Python `array('f')` buffers directly from the Pyodide heap, with no per-frame copy.
- The overlay shows FPS, frame time, scene-update time and draw-submit time, as medians over the last 60 frames.

## Checks that it works (Linux box)

- All three pages rendered the lettering and particles. Screenshots are in `screenshots/`.
- `scripts/interact.mjs` drove real mouse input in headless Chrome. For every version, a drag changed the yaw and the pixels, and releasing after a drag did not launch a firework. A click launched one firework, and the particle count rose from 3,000 to 3,400. There were no page errors. Results are in `screenshots/interaction-check.json`.
- `scripts/compare_states.mjs` ran the same fixed sequence in all three implementations: 120 updates, a drag, 90 updates, a click, and 60 updates. All three ended with 3,400 particles and 1 burst. JavaScript and Python matched exactly. Blood differed from them by at most 0.000129 in the particle buffer and 0.0000100 in the model matrix, which is consistent with small differences in the sine and cosine implementations. The Python comparison used CPython 3.13.5 on the Linux box with the same `scene.py` that Pyodide runs. Results are in `raw/linux-state-compare.json`.

## Method

Each run opened every version once, in rotating order, in a fresh tab with the cache disabled, in headless Chrome. The viewport was 1100 x 800 at device scale 1. Each page got 2 s of warm-up, then an 8 s measurement window. During that window the script did the same drag at 1.5 s and the same clicks at 3 s, 4.5 s and 6 s for every version. Capped runs used Chrome's normal frame cap and had 7 runs. Uncapped runs added `--disable-gpu-vsync --disable-frame-rate-limit` and had 5 runs. Reported values are medians across runs.

- **Time to first rendered frame** runs from navigation start to the moment the first frame has been drawn and `readPixels` has confirmed the GPU finished it.
- **FPS** is the number of animation frames in the window divided by the time between the first and last of them.
- **Scene update per frame** is the host-side time around the language's update call, plus getting the views of its buffers. `performance.now()` has a resolution of about 0.1 ms, so these values for Blood and JavaScript are rounded to 0.1 ms steps.
- **Scene update, batch timing** runs 120 updates with a fixed dt of 1/60 inside the language, repeated 9 times, and takes the median per update. This avoids most of the 0.1 ms rounding and is the better comparison of update cost. It runs after the measurement window, once the three fireworks have been launched.
- **Download size** is the size of every response the page received from the local server, as recorded by Chrome DevTools Protocol. Gzip sizes were computed with gzip level 9. The local server does not compress responses.

## Machines

| Machine | CPU | WebGL2 renderer | Chrome | Capped source | Uncapped source |
|---|---|---|---|---|---|
| Linux box | Intel Xeon, 8 CPUs, 15.6 GB | SwiftShader (software), Vulkan | 157.0.8103.78 | `raw/linux-capped-7runs.json`, started 14:57 HKT | `raw/linux-uncapped-5runs.json`, started 14:44 HKT |
| Windows PC | AMD Ryzen 5 6600H, 12 CPUs, 23.3 GB | AMD Radeon Graphics, Direct3D11 | 159.0.8154.113 | `raw/windows-capped-7runs-console-log.txt` (console log only), started 15:48 HKT | `raw/windows-uncapped-5runs.json`, started 16:08 HKT |
| MacBook Pro | Apple M2 Pro, 12 CPUs, 16 GB | ANGLE Metal Renderer: Apple M2 Pro | 159.0.8154.113 | `raw/mac-capped-7runs.json`, started 16:25 HKT | `raw/mac-uncapped-5runs.json`, started 16:30 HKT |

The Windows capped run printed all 7 rounds and then exited with code 1, because `measure.mjs` looks up the Blood CLI version at the Linux path `/home/box/.local/blood-0.0.28/blood` after the rounds finish and before it writes the JSON. So no JSON exists for it. Its per-round values were read from the console log, which prints them rounded, and transcribed to `raw/windows-capped-7runs-from-console-log.json`. The log does not record the GPU renderer; the renderer and CPU above come from the Windows uncapped JSON saved on the same PC.

## Results: batch scene update (ms per update, median across runs)

| Machine and mode | Blood | JavaScript | Python (Pyodide) | JavaScript / Blood | Python / Blood |
|---|---:|---:|---:|---:|---:|
| Linux, capped (7 runs) | 0.0742 | 0.1667 | 4.0558 | 2.25x | 54.7x |
| Linux, uncapped (5 runs) | 0.0742 | 0.1675 | 4.1167 | 2.26x | 55.5x |
| Windows, capped (7 runs, console log) | 0.0742 | 0.1375 | 4.5692 | 1.85x | 61.6x |
| Windows, uncapped (5 runs) | 0.0758 | 0.1408 | 4.6825 | 1.86x | 61.7x |
| Mac, capped (7 runs) | 0.0650 | 0.0692 | 3.5083 | 1.06x | 54.0x |
| Mac, uncapped (5 runs) | 0.0575 | 0.0667 | 3.5192 | 1.16x | 61.2x |

Charts: `charts/batch-update-three-machines-blood-vs-js.svg` and `charts/batch-update-three-machines-all.svg` (log scale, includes Python).

Per-run batch medians:

| Machine and mode | Blood | JavaScript | Python (Pyodide) |
|---|---|---|---|
| Linux, capped | 0.0742, 0.0750, 0.0742, 0.0750, 0.0742, 0.0742, 0.0767 | 0.1667, 0.1667, 0.1667, 0.1667, 0.1675, 0.1717, 0.1683 | 4.1375, 3.8708, 3.9825, 4.1000, 4.0758, 3.9192, 4.0558 |
| Linux, uncapped | 0.0750, 0.0742, 0.0742, 0.0750, 0.0742 | 0.1708, 0.1683, 0.1667, 0.1675, 0.1675 | 4.2917, 4.1167, 4.1483, 4.0900, 3.9550 |
| Windows, capped (log) | 0.0733, 0.0742, 0.0742, 0.0750, 0.0742, 0.0742, 0.0742 | 0.1442, 0.1367, 0.1425, 0.1375, 0.1375, 0.1367, 0.1375 | 4.4608, 4.5692, 4.4800, 4.5175, 4.6850, 4.5933, 4.6167 |
| Windows, uncapped | 0.0750, 0.0783, 0.0750, 0.0758, 0.0758 | 0.1433, 0.1517, 0.1408, 0.1383, 0.1392 | 4.7925, 4.6825, 4.6108, 4.6583, 4.8642 |
| Mac, capped | 0.0717, 0.0650, 0.0658, 0.0642, 0.0592, 0.0675, 0.0633 | 0.0683, 0.0658, 0.0783, 0.0692, 0.0692, 0.0717, 0.0675 | 3.5375, 3.5200, 3.5083, 3.4758, 3.5042, 3.5283, 3.5017 |
| Mac, uncapped | 0.0575, 0.0592, 0.0567, 0.0575, 0.0575 | 0.0667, 0.0667, 0.0683, 0.0667, 0.0675 | 3.5225, 3.5642, 3.5192, 3.4558, 3.4483 |

On the Mac capped run, the per-run ranges overlap: Blood ranged from 0.0592 to 0.0717 ms and JavaScript from 0.0658 to 0.0783 ms. The medians still put Blood slightly ahead (0.0650 vs 0.0692 ms).

## Results: FPS (median across runs)

| Machine and mode | Blood | JavaScript | Python (Pyodide) |
|---|---:|---:|---:|
| Linux, capped | 60.00 | 60.00 | 60.00 |
| Linux, uncapped | 148.18 | 147.13 | 83.71 |
| Windows, capped (log) | 32.00 | 32.00 | 32.00 |
| Windows, uncapped | 1287.65 | 1299.10 | 177.52 |
| Mac, capped | 59.75 | 59.75 | 59.75 |
| Mac, uncapped | 818.33 | 819.20 | 241.46 |

With the frame cap on, all three versions ran at the same FPS on each machine, so FPS does not separate them. On the Windows capped run the median frame interval was 31.10 ms for all three versions, which matches about 32 FPS rather than 60. Uncapped, Blood and JavaScript were close on every machine. On the Mac they were both about 819 FPS. Python was lower uncapped on every machine.

## Results: time to first rendered frame (ms, median across runs)

| Machine and mode | Blood | JavaScript | Python (Pyodide) |
|---|---:|---:|---:|
| Linux, capped | 95.5 | 94.5 | 1,925.9 |
| Linux, uncapped | 105.0 | 96.2 | 1,875.8 |
| Windows, capped (log) | 68.5 | 61.2 | 1,561.6 |
| Windows, uncapped | 58.4 | 55.4 | 1,634.8 |
| Mac, capped | 43.1 | 36.4 | 1,117.6 |
| Mac, uncapped | 51.3 | 43.1 | 1,113.5 |

JavaScript reached its first frame slightly sooner than Blood on every machine and mode. Python took much longer, mostly because it loads the Pyodide runtime.

## Download size (same on every machine)

| Version | Uncompressed | gzip level 9 |
|---|---:|---:|
| Blood | 65,129 B | 23,896 B |
| JavaScript | 26,187 B | 9,246 B |
| Python (Pyodide) | 13,558,955 B | 6,400,751 B |

- Blood: `scene.wasm` 44,094 B, `blood.js` 1,947 B, plus the shared files and `blood/index.html`.
- JavaScript: `scene.js` 6,629 B, plus the same shared files and `js/index.html`.
- Python: `pyodide.asm.wasm` 9,597,892 B, `python_stdlib.zip` 2,545,550 B, `pyodide.asm.mjs` 1,250,259 B, `pyodide-lock.json` 119,077 B, `pyodide.js` 18,726 B, `scene.py` 6,299 B, `pyboot.js` 2,014 B, plus the shared files and `python/index.html`.

## Tom's manual check on the Mac

Tom opened the pages himself in Chrome on his Mac and read the batch timing from the console. In that manual check the batch median was **Blood 0.1075 ms** and **JavaScript 0.07916666666666666 ms**, so JavaScript was faster than Blood. This is Tom's own manual run, not one of the automated runs above, and no raw file for it is included here. It is reported as he gave it. It shows that on the Mac the two are close enough that a manual check can come out the other way, which fits the small automated gap on the Mac (1.06x capped, 1.16x uncapped), but it does not match the direction of the automated Mac medians.

## Caveats

- GPU drawing goes through the browser's WebGL2 in all three versions, using the same renderer, so frame time is largely shared. With the frame cap on, all three ran at the same FPS on each machine. The language difference shows up in scene-update time, startup and download size.
- The three machines differ in CPU, GPU path (software SwiftShader on Linux, Direct3D11 on Windows, Metal on the Mac) and Chrome version (157 on Linux, 159 on Windows and Mac). Compare versions with each other on the same machine, not absolute numbers across machines.
- The Windows capped results come only from the console log, with values rounded as printed. There is no JSON with the full per-frame data for that run.
- The Linux uncapped FPS depends on SwiftShader's software rasterising, which narrows the FPS gap between versions.
- The Pyodide download, about 13.6 MB uncompressed, is part of the Python cost, and it is most of the Python startup time.
- Python stores state in float32 arrays but does its arithmetic in Python floats (float64) before storing. JavaScript `Float32Array` and Blood `f32` round to float32 at each store.
- The Blood page needs to be served over HTTP. Opening the HTML files directly from disk will not load it.
- `scripts/measure.mjs` and `scripts/measure_uncapped.mjs` call the Blood CLI at `/home/box/.local/blood-0.0.28/blood` unless `BLOOD` is set, only to record its version. On a machine without that path the run fails after measuring, as happened on Windows. Set `BLOOD` to the Blood binary, or note that the prebuilt `scene.wasm` is what runs.
- Earlier Linux runs, `raw/linux-earlier-default-3runs.json` and `raw/linux-earlier-run2-5runs.json`, are kept for completeness and are not used in the tables above.
