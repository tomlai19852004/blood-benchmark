// Shared page host: input, animation loop, performance overlay and measurement hooks.
// Identical for the Blood, JavaScript and Python pages. A version supplies
// window.NYE_BOOT(), which resolves to an implementation object:
//   { name, pointerDown(x,y), pointerMove(x,y), pointerUp(x,y), burst(x,y),
//     update(dt) -> particle count, model() -> Float32Array(16), particles() -> Float32Array,
//     sync() (optional, copies wasm/Pyodide memory into JS views), info }
(function () {
  const stats = {
    version: null,
    ready: false,
    firstFrameMs: null,      // navigation start -> first frame drawn and finished on the GPU
    bootStartMs: null,
    bootDoneMs: null,
    frames: 0,
    samples: [],             // per frame: [t, frameInterval, updateMs, drawMs]
    bursts: 0,
    pointerEvents: 0,
    errors: [],
  };
  window.__nye = stats;
  // Batch scene-update benchmark: median over reps of (time for n updates)/n.
  stats.benchUpdate = function (n, reps) {
    const impl = stats.impl;
    impl.bench(5, 1 / 60); // warm-up
    const per = [];
    for (let r = 0; r < reps; r++) per.push(impl.bench(n, 1 / 60) / n);
    return { n, reps, perUpdateMs: per, medianMs: median(per) };
  };

  function median(a) {
    if (!a.length) return NaN;
    const s = a.slice().sort((x, y) => x - y);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  // Summarise frames whose timestamp is in [fromMs, toMs].
  stats.summarize = function (fromMs, toMs) {
    const rows = stats.samples.filter((s) => s[0] >= fromMs && s[0] <= toMs);
    const iv = rows.map((s) => s[1]).filter((x) => x > 0);
    const up = rows.map((s) => s[2]);
    const dr = rows.map((s) => s[3]);
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
    const span = rows.length > 1 ? rows[rows.length - 1][0] - rows[0][0] : 0;
    return {
      frames: rows.length,
      fps_from_mean_interval: iv.length ? 1000 / mean(iv) : NaN,
      fps_from_count: span > 0 ? ((rows.length - 1) * 1000) / span : NaN,
      frame_interval_median_ms: median(iv),
      frame_interval_p95_ms: iv.length ? iv.slice().sort((a, b) => a - b)[Math.floor(0.95 * (iv.length - 1))] : NaN,
      update_median_ms: median(up),
      update_mean_ms: mean(up),
      update_p95_ms: up.length ? up.slice().sort((a, b) => a - b)[Math.floor(0.95 * (up.length - 1))] : NaN,
      draw_median_ms: median(dr),
      draw_mean_ms: mean(dr),
    };
  };

  // Pixel checksum of the current canvas, to compare versions.
  stats.snapshot = function () {
    const px = stats.renderer.readPixels();
    let h = 2166136261 >>> 0;
    let lit = 0, gold = 0;
    for (let i = 0; i < px.length; i += 4) {
      h ^= px[i]; h = Math.imul(h, 16777619) >>> 0;
      h ^= px[i + 1]; h = Math.imul(h, 16777619) >>> 0;
      h ^= px[i + 2]; h = Math.imul(h, 16777619) >>> 0;
      if (px[i] + px[i + 1] + px[i + 2] > 120) lit++;
      if (px[i] > 170 && px[i + 1] > 110 && px[i + 2] < 120) gold++;
    }
    return { hash: h, litPixels: lit, goldPixels: gold, yaw: stats.impl.yaw ? stats.impl.yaw() : null, particles: stats.lastCount, bursts: stats.bursts };
  };

  window.addEventListener("error", (e) => stats.errors.push(String(e.message)));
  window.addEventListener("unhandledrejection", (e) => stats.errors.push(String(e.reason)));

  async function main() {
    const canvas = document.getElementById("scene");
    const overlay = document.getElementById("overlay");
    const status = document.getElementById("status");
    stats.bootStartMs = performance.now();
    let impl;
    try {
      impl = await window.NYE_BOOT((msg) => { if (status) status.textContent = msg; });
    } catch (e) {
      stats.errors.push(String(e && e.stack || e));
      if (status) status.textContent = "Failed to start: " + e;
      return;
    }
    stats.bootDoneMs = performance.now();
    stats.impl = impl;
    stats.version = impl.name;
    const renderer = window.NYE_RENDERER.create(canvas);
    stats.renderer = renderer;
    stats.glInfo = renderer.info;

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) * canvas.width) / r.width, ((e.clientY - r.top) * canvas.height) / r.height];
    };
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      const [x, y] = pos(e); stats.pointerEvents++; impl.pointerDown(x, y);
    });
    canvas.addEventListener("pointermove", (e) => {
      const [x, y] = pos(e); stats.pointerEvents++; impl.pointerMove(x, y);
    });
    const up = (e) => {
      const [x, y] = pos(e); stats.pointerEvents++;
      const before = impl.bursts();
      impl.pointerUp(x, y);
      stats.bursts = impl.bursts();
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", () => { impl.pointerUp(-1e9, -1e9); });

    let last = null;
    let lastOverlay = 0;
    const recent = [];
    function frame(now) {
      const dt = last === null ? 1 / 60 : (now - last) / 1000;
      const interval = last === null ? 0 : now - last;
      last = now;
      const t0 = performance.now();
      const count = impl.update(dt);
      if (impl.sync) impl.sync();
      const model = impl.model();
      const parts = impl.particles();
      const t1 = performance.now();
      renderer.draw(model, parts, count);
      const t2 = performance.now();
      stats.lastCount = count;
      stats.frames++;
      if (stats.firstFrameMs === null) {
        renderer.readPixels(); // wait until the first frame has actually been rendered
        stats.firstFrameMs = performance.now();
        stats.ready = true;
        if (status) status.textContent = "";
        document.body.dataset.ready = "1";
      } else {
        stats.samples.push([now, interval, t1 - t0, t2 - t1]);
        if (stats.samples.length > 20000) stats.samples.splice(0, 10000);
      }
      recent.push([interval, t1 - t0, t2 - t1]);
      if (recent.length > 60) recent.shift();
      if (now - lastOverlay > 250 && recent.length > 1) {
        lastOverlay = now;
        const iv = recent.slice(1).map((r) => r[0]);
        const up = recent.map((r) => r[1]);
        const dr = recent.map((r) => r[2]);
        const miv = median(iv);
        overlay.textContent =
          impl.name + "\n" +
          "FPS " + (1000 / miv).toFixed(1) + "\n" +
          "frame " + miv.toFixed(2) + " ms\n" +
          "scene update " + median(up).toFixed(3) + " ms\n" +
          "draw submit " + median(dr).toFixed(3) + " ms\n" +
          "particles " + count + "\n" +
          "fireworks " + impl.bursts();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main);
  else main();
})();
