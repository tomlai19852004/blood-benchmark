// Loader for the Python version. Loads Pyodide (CPython compiled to WebAssembly)
// from ./pyodide/, runs scene.py, and passes the model matrix and particle buffer
// from Python memory to the shared WebGL2 renderer as Float32Array views.
(function () {
  async function boot(status) {
    status("Loading Pyodide…");
    const py = await loadPyodide({ indexURL: "pyodide/" });
    status("Starting Python scene…");
    const src = await (await fetch("scene.py")).text();
    py.runPython(src);
    const scene = py.globals.get("scene");
    py.runPython(`
import ctypes
_bm = (ctypes.c_char * (16 * 4)).from_buffer(scene.model)
_bo = (ctypes.c_char * len(scene.out.tobytes())).from_buffer(scene.out)
model_addr = ctypes.addressof(_bm)
out_addr = ctypes.addressof(_bo)
model_first = scene.model[0]

`);
    const modelAddr = py.globals.get("model_addr");
    const outAddr = py.globals.get("out_addr");
    const version = py.version;
    const pyver = py.runPython("import sys; sys.version.split()[0]");
    let heapBuf = null;
    let model = null, out = null;
    const refresh = () => {
      // Pyodide keeps its heap in the wasm memory; find the current buffer.
      const h = py.HEAPF32 || (py._module && py._module.HEAPF32);
      if (!h) throw new Error("cannot access Pyodide heap");
      if (h.buffer !== heapBuf) {
        heapBuf = h.buffer;
        model = new Float32Array(heapBuf, modelAddr, 16);
        out = new Float32Array(heapBuf, outAddr, 7800 * 8);
      }
    };
    return {
      name: "Python (Pyodide)",
      pointerDown: (x, y) => scene.pointer_down(x, y),
      pointerMove: (x, y) => scene.pointer_move(x, y),
      pointerUp: (x, y) => scene.pointer_up(x, y),
      update: (dt) => scene.update(dt),
      sync: refresh,
      model: () => model,
      particles: () => out,
      bench: (n, dt) => scene.bench(n, dt),
      bursts: () => scene.bursts,
      yaw: () => scene.yaw,
      info: { pyodide: version, python: pyver },
    };
  }
  window.NYE_BOOT = boot;
})();
