// JavaScript implementation of the Happy New Year scene logic.
// Runs in the browser. Node.js only serves the files; it does not run the scene.
// The Blood and Python versions implement the same algorithm step for step.
(function () {
  const AMBIENT = 3000;        // background sparkle particles
  const BURST = 400;           // particles per firework
  const MAX_FW = 12;           // firework slots (oldest is recycled)
  const MAXP = AMBIENT + BURST * MAX_FW;
  const PF = 8;                // floats per particle in the output buffer
  const SEED = 2463534242;

  class Scene {
    constructor() {
      this.rng = SEED >>> 0;
      // ambient state
      this.ax = new Float32Array(AMBIENT); this.ay = new Float32Array(AMBIENT); this.az = new Float32Array(AMBIENT);
      this.aph = new Float32Array(AMBIENT); this.asp = new Float32Array(AMBIENT);
      this.asz = new Float32Array(AMBIENT); this.ahue = new Float32Array(AMBIENT);
      // firework state
      const F = BURST * MAX_FW;
      this.fx = new Float32Array(F); this.fy = new Float32Array(F); this.fz = new Float32Array(F);
      this.fvx = new Float32Array(F); this.fvy = new Float32Array(F); this.fvz = new Float32Array(F);
      this.flife = new Float32Array(F); this.fmax = new Float32Array(F);
      this.fcr = new Float32Array(F); this.fcg = new Float32Array(F); this.fcb = new Float32Array(F);
      this.slotLife = new Float32Array(MAX_FW);
      this.nextSlot = 0;
      this.bursts = 0;

      this.yaw = 0.0; this.pitch = 0.0;
      this.dragging = false; this.moved = 0.0;
      this.lastX = 0.0; this.lastY = 0.0;
      this.time = 0.0;

      this.model = new Float32Array(16);
      this.out = new Float32Array(MAXP * PF);
      this.count = 0;

      for (let i = 0; i < AMBIENT; i++) {
        this.ax[i] = (this.rand() * 2.0 - 1.0) * 11.0;
        this.ay[i] = (this.rand() * 2.0 - 1.0) * 6.5;
        this.az[i] = (this.rand() * 2.0 - 1.0) * 6.0 - 1.0;
        this.aph[i] = this.rand() * 6.2831855;
        this.asp[i] = 0.25 + this.rand() * 0.6;
        this.asz[i] = 0.05 + this.rand() * 0.08;
        this.ahue[i] = this.rand();
      }
    }

    rand() {
      let x = this.rng;
      x = (x ^ (x << 13)) >>> 0;
      x = (x ^ (x >>> 17)) >>> 0;
      x = (x ^ (x << 5)) >>> 0;
      this.rng = x;
      return (x >>> 8) / 16777216.0;
    }

    pointerDown(x, y) { this.dragging = true; this.moved = 0.0; this.lastX = x; this.lastY = y; }
    pointerMove(x, y) {
      if (!this.dragging) return;
      const dx = x - this.lastX, dy = y - this.lastY;
      this.yaw += dx * 0.008;
      this.pitch += dy * 0.008;
      if (this.pitch > 1.2) this.pitch = 1.2;
      if (this.pitch < -1.2) this.pitch = -1.2;
      this.moved += Math.abs(dx) + Math.abs(dy);
      this.lastX = x; this.lastY = y;
    }
    pointerUp(x, y) {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.moved < 5.0) this.burst(x, y);
    }

    // x, y in canvas pixels
    burst(x, y) {
      const halfH = Math.tan(Math.PI / 8.0) * 17.0;
      const wx = (x / 960.0 - 0.5) * 2.0 * halfH * (960.0 / 600.0);
      const wy = (0.5 - y / 600.0) * 2.0 * halfH;
      const wz = 2.2;
      const slot = this.nextSlot;
      this.nextSlot = (this.nextSlot + 1) % MAX_FW;
      this.slotLife[slot] = 2.6;
      this.bursts++;
      const cr0 = this.rand(), cg0 = this.rand(), cb0 = this.rand();
      const cr = 0.55 + 0.45 * cr0, cg = 0.35 + 0.6 * cg0, cb = 0.25 + 0.75 * cb0;
      for (let k = 0; k < BURST; k++) {
        const i = slot * BURST + k;
        const u = this.rand() * 2.0 - 1.0;
        const th = this.rand() * 6.2831855;
        const sp = 1.6 + this.rand() * 3.2;
        const r = Math.sqrt(1.0 - u * u);
        this.fx[i] = wx; this.fy[i] = wy; this.fz[i] = wz;
        this.fvx[i] = r * Math.cos(th) * sp;
        this.fvy[i] = r * Math.sin(th) * sp;
        this.fvz[i] = u * sp;
        this.fmax[i] = 1.6 + this.rand() * 1.0;
        this.flife[i] = this.fmax[i];
        this.fcr[i] = cr; this.fcg[i] = cg; this.fcb[i] = cb;
      }
    }

    // Runs n scene updates with a fixed dt and returns elapsed milliseconds.
    // Used only by the measurement script.
    bench(n, dt) {
      const t0 = performance.now();
      for (let i = 0; i < n; i++) this.update(dt);
      return performance.now() - t0;
    }

    update(dt) {
      if (dt > 0.05) dt = 0.05;
      if (dt < 0.0) dt = 0.0;
      this.time += dt;
      if (!this.dragging) this.yaw += 0.3 * dt;
      const t = this.time;

      // model matrix = Ry(yaw) * Rx(pitch), column-major
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      const cx = Math.cos(this.pitch), sx = Math.sin(this.pitch);
      const m = this.model;
      m[0] = cy;  m[1] = 0.0; m[2] = -sy; m[3] = 0.0;
      m[4] = sy * sx; m[5] = cx; m[6] = cy * sx; m[7] = 0.0;
      m[8] = sy * cx; m[9] = -sx; m[10] = cy * cx; m[11] = 0.0;
      m[12] = 0.0; m[13] = 0.0; m[14] = 0.0; m[15] = 1.0;

      const o = this.out;
      let n = 0;
      for (let i = 0; i < AMBIENT; i++) {
        let y = this.ay[i] + this.asp[i] * dt;
        if (y > 6.5) y -= 13.0;
        this.ay[i] = y;
        const x = this.ax[i] + Math.sin(t * 0.7 + this.aph[i]) * 0.25 * dt;
        this.ax[i] = x;
        const tw = 0.55 + 0.45 * Math.sin(t * 3.0 + this.aph[i] * 2.0);
        const h = this.ahue[i];
        const j = n * PF;
        o[j] = x; o[j + 1] = y; o[j + 2] = this.az[i];
        o[j + 3] = this.asz[i];
        o[j + 4] = 1.0; o[j + 5] = 0.8 + 0.2 * h; o[j + 6] = 0.45 + 0.5 * h;
        o[j + 7] = tw;
        n++;
      }
      for (let s = 0; s < MAX_FW; s++) {
        if (this.slotLife[s] <= 0.0) continue;
        this.slotLife[s] -= dt;
        for (let k = 0; k < BURST; k++) {
          const i = s * BURST + k;
          if (this.flife[i] <= 0.0) continue;
          this.flife[i] -= dt;
          this.fvy[i] -= 2.4 * dt;
          const drag = 1.0 - 0.6 * dt;
          this.fvx[i] *= drag; this.fvy[i] *= drag; this.fvz[i] *= drag;
          this.fx[i] += this.fvx[i] * dt;
          this.fy[i] += this.fvy[i] * dt;
          this.fz[i] += this.fvz[i] * dt;
          if (this.flife[i] <= 0.0) continue;
          const a = this.flife[i] / this.fmax[i];
          const j = n * PF;
          o[j] = this.fx[i]; o[j + 1] = this.fy[i]; o[j + 2] = this.fz[i];
          o[j + 3] = 0.12 + 0.1 * a;
          o[j + 4] = this.fcr[i]; o[j + 5] = this.fcg[i]; o[j + 6] = this.fcb[i];
          o[j + 7] = a;
          n++;
        }
      }
      this.count = n;
      return n;
    }
  }

  window.NYE_JS_SCENE = { Scene, AMBIENT, BURST, MAX_FW, MAXP };
})();
