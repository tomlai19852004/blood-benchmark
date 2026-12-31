// Measures the three Happy New Year pages in headless Chrome.
// Usage: node scripts/measure.mjs [runs=7]
// Each run opens every version once, in rotating order, in a fresh tab with the
// browser cache disabled. Same viewport, warm-up and measurement window for all.
import { launchChrome, newPage } from "./cdp.mjs";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import os from "node:os";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const site = path.join(root, "site");
const rawDir = path.join(root, "raw");
fs.mkdirSync(rawDir, { recursive: true });
const RUNS = Number(process.argv[2] || 7);
const PORT = 8091;
const CDP_PORT = 9337;
const VIEWPORT = { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false };
const WARMUP_MS = 2000;
const MEASURE_MS = 8000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const VERSIONS = ["blood", "js", "python"];

const server = spawn(process.execPath, [path.join(site, "server.mjs"), String(PORT)], { stdio: "ignore" });
await sleep(800);

const chrome = await launchChrome(CDP_PORT, ["--disable-gpu-vsync", "--disable-frame-rate-limit"]);
const meta = {
  startedLocal: new Date().toString(),
  browser: chrome.version,
  node: process.version,
  platform: `${os.type()} ${os.release()} ${os.arch()}`,
  cpu: os.cpus()[0].model,
  cpuCount: os.cpus().length,
  memGB: +(os.totalmem() / 2 ** 30).toFixed(1),
  loadBefore: os.loadavg(),
  viewport: VIEWPORT,
  warmupMs: WARMUP_MS,
  measureMs: MEASURE_MS,
  runs: RUNS,
  headless: true, vsync: "disabled (--disable-gpu-vsync --disable-frame-rate-limit)",
};

async function measureOne(v) {
  const p = await newPage(CDP_PORT);
  const requests = new Map();
  const finished = [];
  p.on((m) => {
    if (m.method === "Network.responseReceived") {
      requests.set(m.params.requestId, { url: m.params.response.url, status: m.params.response.status, mime: m.params.response.mimeType, fromCache: m.params.response.fromDiskCache });
    } else if (m.method === "Network.loadingFinished") {
      const r = requests.get(m.params.requestId);
      if (r) finished.push({ ...r, encodedDataLength: m.params.encodedDataLength });
    }
  });
  await p.send("Page.enable");
  await p.send("Network.enable");
  await p.send("Network.setCacheDisabled", { cacheDisabled: true });
  await p.send("Emulation.setDeviceMetricsOverride", VIEWPORT);
  await p.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/${v}/index.html` });
  let ready = false;
  for (let i = 0; i < 600; i++) {
    try { if (await p.evaluate("!!(window.__nye && window.__nye.ready)")) { ready = true; break; } } catch {}
    await sleep(100);
  }
  if (!ready) {
    const errs = await p.evaluate("JSON.stringify(window.__nye ? window.__nye.errors : ['no stats'])");
    await p.close();
    return { version: v, ready: false, errors: JSON.parse(errs) };
  }
  const first = await p.evaluate("JSON.stringify({firstFrameMs: window.__nye.firstFrameMs, bootStartMs: window.__nye.bootStartMs, bootDoneMs: window.__nye.bootDoneMs, gl: window.__nye.glInfo})");
  const f = JSON.parse(first);
  await sleep(WARMUP_MS);
  const rect = JSON.parse(await p.evaluate("JSON.stringify(document.getElementById('scene').getBoundingClientRect())"));
  const t0 = await p.evaluate("performance.now()");
  // Scripted interaction during the window, identical for every version:
  // a drag at 1.5 s, clicks (fireworks) at 3 s, 4.5 s and 6 s.
  const events = [];
  const drag = async () => {
    const x0 = rect.left + 300, y0 = rect.top + 420;
    await p.send("Input.dispatchMouseEvent", { type: "mousePressed", x: x0, y: y0, button: "left", clickCount: 1 });
    for (let i = 1; i <= 10; i++) { await p.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0 + i * 15, y: y0 + i * 2, button: "left" }); await sleep(16); }
    await p.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x0 + 150, y: y0 + 20, button: "left", clickCount: 1 });
  };
  const click = async (dx) => {
    const x = rect.left + 650 + dx, y = rect.top + 140;
    await p.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await p.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  };
  const schedule = [[1500, () => drag()], [3000, () => click(0)], [4500, () => click(60)], [6000, () => click(-80)]];
  const start = Date.now();
  for (const [at, fn] of schedule) {
    const wait = at - (Date.now() - start);
    if (wait > 0) await sleep(wait);
    await fn();
    events.push(at);
  }
  const left = MEASURE_MS - (Date.now() - start);
  if (left > 0) await sleep(left);
  const t1 = await p.evaluate("performance.now()");
  const summary = JSON.parse(await p.evaluate(`JSON.stringify(window.__nye.summarize(${t0}, ${t1}))`));
  const snap = JSON.parse(await p.evaluate("JSON.stringify(window.__nye.snapshot())"));
  // Batch scene-update timing (inside the language, fixed dt = 1/60), with the
  // fireworks from the interaction still alive or just expired.
  const batch = JSON.parse(await p.evaluate("JSON.stringify(window.__nye.benchUpdate(120, 9))"));
  const errors = JSON.parse(await p.evaluate("JSON.stringify(window.__nye.errors)"));
  await sleep(200);
  await p.close();
  // Download size: files the page actually requested.
  const files = [];
  for (const r of finished) {
    const u = new URL(r.url);
    if (u.hostname !== "127.0.0.1") continue;
    let rel = decodeURIComponent(u.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const fp = path.join(site, rel);
    if (!fs.existsSync(fp)) continue;
    const buf = fs.readFileSync(fp);
    files.push({ path: rel, status: r.status, bytes: buf.length, gzipBytes: zlib.gzipSync(buf, { level: 9 }).length, encodedDataLength: r.encodedDataLength });
  }
  const totalBytes = files.reduce((a, b) => a + b.bytes, 0);
  const totalGzip = files.reduce((a, b) => a + b.gzipBytes, 0);
  const totalEncoded = files.reduce((a, b) => a + b.encodedDataLength, 0);
  return {
    version: v, ready: true,
    firstFrameMs: f.firstFrameMs, bootStartMs: f.bootStartMs, bootDoneMs: f.bootDoneMs, gl: f.gl,
    window: { t0, t1, ms: t1 - t0 },
    summary, snap, batch, errors,
    download: { files, totalBytes, totalGzip, totalEncodedDataLength: totalEncoded },
  };
}

const runs = [];
for (let i = 0; i < RUNS; i++) {
  const order = VERSIONS.map((_, k) => VERSIONS[(k + i) % VERSIONS.length]);
  const row = { run: i + 1, order, load: os.loadavg() };
  for (const v of order) {
    row[v] = await measureOne(v);
    const m = row[v];
    console.log(`run ${i + 1} ${v}: first ${m.firstFrameMs?.toFixed(1)} ms, fps ${m.summary?.fps_from_count?.toFixed(2)}, frame ${m.summary?.frame_interval_median_ms?.toFixed(2)} ms, update/frame ${m.summary?.update_median_ms?.toFixed(3)} ms, batch update ${m.batch?.medianMs?.toFixed(4)} ms, bytes ${m.download?.totalBytes}`);
  }
  runs.push(row);
}
meta.loadAfter = os.loadavg();
meta.bloodVersion = execSync(`${process.env.BLOOD || "/home/box/.local/blood-0.0.28/blood"} --version`).toString().trim();
meta.pyodide = JSON.parse(fs.readFileSync(path.join(site, "python/pyodide/package.json"))).version;
fs.writeFileSync(path.join(rawDir, "measure.json"), JSON.stringify({ meta, runs }, null, 1));
chrome.proc.kill();
server.kill();
console.log("wrote raw/measure-uncapped.json");
