# Run the 3D Happy New Year comparison on your Mac

Everything needed is in this folder, including the Pyodide runtime for the Python version and the prebuilt Blood `scene.wasm`. You do not need to install Blood to view the pages. You need Node.js, or Python 3 as a fallback server, and a browser with WebGL2, such as Chrome or Safari.

## 1. Unpack and start a local server

```sh
tar -xzf happy-new-year-3d.tar.gz
cd happy-new-year-3d/site
node server.mjs 8080
```

If you do not have Node.js, use Python's built-in server instead. It only serves the files. The Python scene itself still runs in the browser through Pyodide.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

## 2. Open the pages

Open http://127.0.0.1:8080/ in the browser. It links to the three versions:

- http://127.0.0.1:8080/blood/ is Blood, compiled to WebAssembly.
- http://127.0.0.1:8080/js/ is JavaScript. Node.js only serves the files.
- http://127.0.0.1:8080/python/ is Python, running in the browser through Pyodide. It takes a moment longer to start.

Open the pages over http://, not by double-clicking the HTML files, because the Blood WebAssembly and Pyodide need to be served.

## 3. Controls

- Drag on the canvas to rotate the 3D text.
- Click or tap, meaning press and release without moving, to launch a firework where you clicked.
- The overlay at the top left shows FPS, frame time, scene-update time and draw-submit time.

On a 60 Hz display, all three versions will probably show about 60 FPS. The scene-update time in the overlay is the number that differs between languages. Chrome reports it in steps of about 0.1 ms.

## 4. Optional: rerun the measurements on the Mac

This needs Node.js 22 or newer and Google Chrome.

```sh
cd happy-new-year-3d
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/measure.mjs 7
python3 scripts/summarize.py
node scripts/interact.mjs
```

`measure.mjs` starts its own server on port 8091 and headless Chrome on port 9337, and writes `raw/measure.json`. `interact.mjs` needs the site served at http://127.0.0.1:8088, for example with `node site/server.mjs 8088` in another terminal. It writes screenshots and `screenshots/interaction-check.json`.

## 5. Optional: rebuild the Blood WebAssembly

This needs Blood 0.0.28, clang and `wasm-ld`.

```sh
cd happy-new-year-3d
BLOOD=/path/to/blood-0.0.28/blood sh scripts/build_blood.sh
```

## Checksums

```sh
shasum -a 256 -c SHA256SUMS
```
