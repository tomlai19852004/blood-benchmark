// Checks that the three scene implementations produce the same state.
// Each runs the same fixed sequence: 120 updates at dt=1/60, a drag, 90 updates,
// a click (firework), 60 updates. Outputs are compared numerically.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const site = new URL("../site/", import.meta.url).pathname;

// JS
globalThis.window = {};
await import(site + "js/scene.js");
const s = new window.NYE_JS_SCENE.Scene();
const seq = (sc, api) => {
  for (let i = 0; i < 120; i++) api.update(sc, 1 / 60);
  api.down(sc, 300, 400); api.move(sc, 380, 410); api.move(sc, 450, 430); api.up(sc, 450, 430);
  for (let i = 0; i < 90; i++) api.update(sc, 1 / 60);
  api.down(sc, 700, 150); api.up(sc, 700, 150);
  for (let i = 0; i < 60; i++) api.update(sc, 1 / 60);
};
seq(s, { update: (o, dt) => o.update(dt), down: (o, x, y) => o.pointerDown(x, y), move: (o, x, y) => o.pointerMove(x, y), up: (o, x, y) => o.pointerUp(x, y) });
const js = { model: Array.from(s.model), out: Array.from(s.out.slice(0, s.count * 8)), count: s.count, yaw: s.yaw, bursts: s.bursts };

// Blood
const bytes = fs.readFileSync(site + "blood/scene.wasm");
let mem, ptrs = {};
const { instance } = await WebAssembly.instantiate(bytes, { env: {
  register_buffers(mp, ml, op, ol) { ptrs = { mp, ml, op, ol }; },
  host_now_ms() { return performance.now(); },
} });
const e = instance.exports;
if (e.__wasm_call_ctors) e.__wasm_call_ctors();
const h = e.scene_new();
e.scene_register(h);
let count = 0;
seq(null, { update: (_, dt) => { count = e.scene_update(h, dt); }, down: (_, x, y) => e.scene_pointer_down(h, x, y), move: (_, x, y) => e.scene_pointer_move(h, x, y), up: (_, x, y) => e.scene_pointer_up(h, x, y) });
mem = e.memory.buffer;
const blood = { model: Array.from(new Float32Array(mem, ptrs.mp, 16)), out: Array.from(new Float32Array(mem, ptrs.op, count * 8)), count, yaw: e.scene_yaw(h), bursts: e.scene_bursts(h) };

// Python (CPython on this machine, same source as the Pyodide page)
const py = execFileSync("python3", ["-c", `
import json, sys
sys.path.insert(0, ${JSON.stringify(site + "python")})
import scene
s = scene.scene
for i in range(120): s.update(1/60)
s.pointer_down(300, 400); s.pointer_move(380, 410); s.pointer_move(450, 430); s.pointer_up(450, 430)
for i in range(90): s.update(1/60)
s.pointer_down(700, 150); s.pointer_up(700, 150)
for i in range(60): s.update(1/60)
print(json.dumps({"model": list(s.model), "out": list(s.out[:s.count*8]), "count": s.count, "yaw": s.yaw, "bursts": s.bursts}))
`]).toString();
const python = JSON.parse(py);

function cmp(a, b, name) {
  let maxAbs = 0, maxRel = 0;
  const n = Math.min(a.out.length, b.out.length);
  for (let i = 0; i < n; i++) {
    const d = Math.abs(a.out[i] - b.out[i]);
    if (d > maxAbs) maxAbs = d;
    const r = d / Math.max(1e-6, Math.abs(a.out[i]));
    if (r > maxRel) maxRel = r;
  }
  let mMax = 0;
  for (let i = 0; i < 16; i++) mMax = Math.max(mMax, Math.abs(a.model[i] - b.model[i]));
  return { pair: name, countA: a.count, countB: b.count, burstsA: a.bursts, burstsB: b.bursts, yawA: a.yaw, yawB: b.yaw, particleMaxAbsDiff: maxAbs, modelMaxAbsDiff: mMax };
}
const res = [cmp(js, blood, "js vs blood"), cmp(js, python, "js vs python"), cmp(blood, python, "blood vs python")];
console.log(JSON.stringify(res, null, 1));
fs.writeFileSync(new URL("../raw/state-compare.json", import.meta.url).pathname, JSON.stringify(res, null, 1));
