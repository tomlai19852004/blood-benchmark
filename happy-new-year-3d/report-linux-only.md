# 3D Happy New Year: Blood vs JavaScript vs Python in the browser

Measured on the shared Linux box, Thursday 31 Dec 2026, 14:57 HKT (default run). Nothing was published or deployed.

## What was built

The same interactive 3D scene, three times. It shows extruded 3D "HAPPY NEW YEAR" lettering (194 voxel cubes) and 3,000 background sparkle particles. Drag to rotate. Click or tap to launch a firework of 400 particles, with up to 12 fireworks alive at once. The canvas is 960 x 600.

All three pages share the same letter geometry (`site/shared/letters.js`), the same WebGL2 renderer and shaders (`site/shared/renderer.js`), and the same page host, input handling, overlay and timers (`site/shared/host.js`). Each language implements only the scene logic: rotation from dragging, particle motion, firework bursts, the 4x4 model matrix, and the particle vertex buffer.

| Version | Scene logic | What the browser loads for the language |
|---|---|---|
| Blood | `blood/ws/app/main.blood`, compiled by Blood 0.0.28 to `wasm32-unknown-unknown` (`site/blood/scene.wasm`) | `scene.wasm` plus a small JS loader, `site/blood/blood.js` |
| JavaScript | `site/js/scene.js`, browser JavaScript | `scene.js` |
| Python | `site/python/scene.py`, run by Pyodide 314.0.8 (CPython 3.14 compiled to WebAssembly) | Pyodide runtime plus `scene.py` and `pyboot.js` |

- **Blood and WebGL.** I did not use blood-web. It is experimental, and no checkout of it was on the box. Instead I wrote a small, explicit JS loader (`site/blood/blood.js`, 1,947 bytes). Blood calls one imported host function, `register_buffers`, once at startup so the loader learns where its buffers are. After that, Blood writes the model matrix and particle buffer into wasm memory, and the shared renderer draws them with WebGL2. So Blood computes the scene, and the WebGL calls themselves are made by the shared JS renderer, the same as for the other two versions.
- **Node.js does not run the 3D scene.** `site/server.mjs` is a Node.js static file server. The JavaScript scene runs in the browser.
- **Python runs in the browser through Pyodide.** A Python static server is not used as the Python implementation. The renderer reads the Python `array('f')` buffers directly from the Pyodide heap, with no per-frame copy.
- The overlay shows FPS, frame time, scene-update time and draw-submit time, as medians over the last 60 frames.

## Checks that it works

- All three pages rendered the lettering and particles. Screenshots are in `screenshots/`.
- `scripts/interact.mjs` drove real mouse input in headless Chrome. For every version, a drag changed the yaw and the pixels, and releasing after a drag did not launch a firework. A click launched one firework, and the particle count rose from 3,000 to 3,400. There were no page errors. Results are in `screenshots/interaction-check.json`.
- `scripts/compare_states.mjs` ran the same fixed sequence in all three implementations: 120 updates, a drag, 90 updates, a click, and 60 updates. All three ended with 3,400 particles and 1 burst. JavaScript and Python matched exactly. Blood differed from them by at most 0.000129 in the particle buffer and 0.0000100 in the model matrix, which is consistent with small differences in the sine and cosine implementations. The Python comparison used CPython 3.13.5 on this machine with the same `scene.py` that Pyodide runs. Results are in `raw/state-compare.json`.

## Results

Medians across runs. The default run had 7 runs, and the uncapped run had 5. Each run opened every version once, in rotating order, in a fresh tab with the cache disabled. The viewport was 1100 x 800 at device scale 1. Each page got 2 s of warm-up, then an 8 s measurement window. During that window the script did the same drag at 1.5 s and the same clicks at 3 s, 4.5 s and 6 s for every version.

Default, with Chrome's normal 60 Hz frame cap:

| Metric | Blood | JavaScript | Python (Pyodide) |
|---|---:|---:|---:|
| Download, uncompressed | 65,129 B | 26,187 B | 13,558,955 B |
| Download, gzip level 9 | 23,896 B | 9,246 B | 6,400,751 B |
| Time to first rendered frame | 95.5 ms | 94.5 ms | 1,925.9 ms |
| FPS | 60.00 | 60.00 | 60.00 |
| Frame interval, median | 16.7 ms | 16.7 ms | 16.7 ms |
| Scene update per frame, median (timer steps of 0.1 ms) | 0.1 ms | 0.2 ms | 5.0 ms |
| Scene update, batch timing | 0.0742 ms | 0.1667 ms | 4.0558 ms |
| Draw submit per frame, mean | 0.0387 ms | 0.0425 ms | 0.0398 ms |

With `--disable-gpu-vsync --disable-frame-rate-limit`, so the frame cap no longer hides differences:

| Metric | Blood | JavaScript | Python (Pyodide) |
|---|---:|---:|---:|
| FPS | 148.2 | 147.1 | 83.7 |
| Frame interval, median | 6.6 ms | 6.7 ms | 11.9 ms |
| Frame interval, p95 | 7.7 ms | 7.8 ms | 13.9 ms |
| Scene update, batch timing | 0.0742 ms | 0.1675 ms | 4.1167 ms |
| Time to first rendered frame | 105.0 ms | 96.2 ms | 1,875.8 ms |

Download contents, uncompressed:

- **Blood, 65,129 B:** `scene.wasm` 44,094 B, `blood.js` 1,947 B, plus the shared `host.js`, `renderer.js`, `letters.js` and `page.css`, and `blood/index.html`.
- **JavaScript, 26,187 B:** `scene.js` 6,629 B, plus the same shared files and `js/index.html`.
- **Python, 13,558,955 B:** `pyodide.asm.wasm` 9,597,892 B, `python_stdlib.zip` 2,545,550 B, `pyodide.asm.mjs` 1,250,259 B, `pyodide-lock.json` 119,077 B, `pyodide.js` 18,726 B, `scene.py` 6,299 B, `pyboot.js` 2,014 B, plus the shared files and `python/index.html`.

The download figures are the file sizes of every response the page received from the local server, as recorded by Chrome DevTools Protocol. Gzip sizes were computed from those files with gzip level 9. The local server does not compress responses.

Charts: `charts/scene-update-ms.svg`, `charts/first-frame-ms.svg`, `charts/download-bytes.svg`, `charts/fps-uncapped.svg`.

### How the timings were taken

- **Time to first rendered frame** runs from navigation start to the moment the first frame has been drawn and `readPixels` has confirmed the GPU finished it.
- **FPS** is the number of animation frames in the window divided by the time between the first and last of them.
- **Scene update per frame** is the host-side time around the language's update call, plus getting the views of its buffers. It includes the JS-to-wasm or JS-to-Python call boundary. `performance.now()` had a resolution of 0.1 ms in this Chrome, so values for Blood and JavaScript are rounded to 0.1 ms steps.
- **Scene update, batch timing** runs 120 updates with a fixed dt of 1/60 inside the language, repeated 9 times, and takes the median per update. Blood reads the host clock through one import. This avoids most of the 0.1 ms rounding and is the better comparison of update cost. It runs after the measurement window, once the three fireworks have been launched.
- **Draw submit** is the CPU time spent in the shared renderer's WebGL calls. Its median was 0 because it is usually below 0.1 ms, so the mean is reported. It does not include GPU execution time. I did not measure GPU time separately.

## Environment

- Google Chrome 157.0.8103.78, headless. WebGL2 ran on SwiftShader, a software renderer: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))".
- Intel Xeon, 8 CPUs, 15.6 GB RAM, Linux x86_64.
- Load average was 3.28 before and 1.82 after the default run, and 2.69 before and 5.64 after the uncapped run.
- Blood 0.0.28, Node.js v24.24.0, Pyodide 314.0.8.

## Caveats

- GPU drawing goes through the browser's WebGL2 in all three versions, using the same renderer, so frame time is largely shared. With the normal 60 Hz cap, all three ran at 60 FPS. The language difference shows up in scene-update time, startup and download size.
- These numbers come from a software renderer on a Linux Xeon. On Tom's Apple Silicon Mac the absolute FPS and frame times will differ. Compare the versions with each other on the same machine.
- The uncapped FPS depends on SwiftShader's software rasterising of the 960 x 600 canvas, which takes several ms per frame for every version. That shared cost narrows the FPS gap between versions.
- The Pyodide download, about 13.6 MB uncompressed, is part of the Python cost, because the page loads it. It is also most of the Python startup time.
- Python stores state in float32 arrays, but does its arithmetic in Python floats, which are float64, before storing. JavaScript `Float32Array` and Blood `f32` round to float32 at each store as well. The state comparison still matched JavaScript exactly.
- The Blood page needs the wasm served over HTTP. Opening the HTML files directly from disk will not load it.
- Nothing here was tested on macOS.
