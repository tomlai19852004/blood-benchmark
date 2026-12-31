# Python implementation of the Happy New Year scene logic, run in the browser by Pyodide.
# Same algorithm as site/js/scene.js and blood/ws/app/main.blood.
# State and output buffers are float32 arrays (array('f')), matching Float32Array in JS.
import math
from array import array

AMBIENT = 3000
BURST = 400
MAX_FW = 12
MAXP = AMBIENT + BURST * MAX_FW
PF = 8
M32 = 0xFFFFFFFF


class Scene:
    def __init__(self):
        self.rng = 2463534242
        z = lambda n: array("f", bytes(4 * n))
        self.ax = z(AMBIENT); self.ay = z(AMBIENT); self.az = z(AMBIENT)
        self.aph = z(AMBIENT); self.asp = z(AMBIENT); self.asz = z(AMBIENT); self.ahue = z(AMBIENT)
        F = BURST * MAX_FW
        self.fx = z(F); self.fy = z(F); self.fz = z(F)
        self.fvx = z(F); self.fvy = z(F); self.fvz = z(F)
        self.flife = z(F); self.fmax = z(F)
        self.fcr = z(F); self.fcg = z(F); self.fcb = z(F)
        self.slot_life = z(MAX_FW)
        self.next_slot = 0
        self.bursts = 0
        self.yaw = 0.0
        self.pitch = 0.0
        self.dragging = False
        self.moved = 0.0
        self.last_x = 0.0
        self.last_y = 0.0
        self.time = 0.0
        self.model = z(16)
        self.out = z(MAXP * PF)
        self.count = 0
        r = self.rand
        for i in range(AMBIENT):
            self.ax[i] = (r() * 2.0 - 1.0) * 11.0
            self.ay[i] = (r() * 2.0 - 1.0) * 6.5
            self.az[i] = (r() * 2.0 - 1.0) * 6.0 - 1.0
            self.aph[i] = r() * 6.2831855
            self.asp[i] = 0.25 + r() * 0.6
            self.asz[i] = 0.05 + r() * 0.08
            self.ahue[i] = r()

    def rand(self):
        x = self.rng
        x = (x ^ (x << 13)) & M32
        x = (x ^ (x >> 17)) & M32
        x = (x ^ (x << 5)) & M32
        self.rng = x
        return (x >> 8) / 16777216.0

    def pointer_down(self, x, y):
        self.dragging = True
        self.moved = 0.0
        self.last_x = x
        self.last_y = y

    def pointer_move(self, x, y):
        if not self.dragging:
            return
        dx = x - self.last_x
        dy = y - self.last_y
        self.yaw += dx * 0.008
        self.pitch += dy * 0.008
        if self.pitch > 1.2:
            self.pitch = 1.2
        if self.pitch < -1.2:
            self.pitch = -1.2
        self.moved += abs(dx) + abs(dy)
        self.last_x = x
        self.last_y = y

    def pointer_up(self, x, y):
        if not self.dragging:
            return
        self.dragging = False
        if self.moved < 5.0:
            self.burst(x, y)

    def burst(self, x, y):
        r = self.rand
        half_h = math.tan(math.pi / 8.0) * 17.0
        wx = (x / 960.0 - 0.5) * 2.0 * half_h * (960.0 / 600.0)
        wy = (0.5 - y / 600.0) * 2.0 * half_h
        wz = 2.2
        slot = self.next_slot
        self.next_slot = (self.next_slot + 1) % MAX_FW
        self.slot_life[slot] = 2.6
        self.bursts += 1
        cr = 0.55 + 0.45 * r()
        cg = 0.35 + 0.6 * r()
        cb = 0.25 + 0.75 * r()
        for k in range(BURST):
            i = slot * BURST + k
            u = r() * 2.0 - 1.0
            th = r() * 6.2831855
            sp = 1.6 + r() * 3.2
            rr = math.sqrt(1.0 - u * u)
            self.fx[i] = wx; self.fy[i] = wy; self.fz[i] = wz
            self.fvx[i] = rr * math.cos(th) * sp
            self.fvy[i] = rr * math.sin(th) * sp
            self.fvz[i] = u * sp
            self.fmax[i] = 1.6 + r() * 1.0
            self.flife[i] = self.fmax[i]
            self.fcr[i] = cr; self.fcg[i] = cg; self.fcb[i] = cb

    def bench(self, n, dt):
        # Runs n scene updates with a fixed dt and returns elapsed milliseconds.
        # Used only by the measurement script.
        import time
        t0 = time.perf_counter()
        for _ in range(n):
            self.update(dt)
        return (time.perf_counter() - t0) * 1000.0

    def update(self, dt):
        sin = math.sin
        if dt > 0.05:
            dt = 0.05
        if dt < 0.0:
            dt = 0.0
        self.time += dt
        if not self.dragging:
            self.yaw += 0.3 * dt
        t = self.time

        cy = math.cos(self.yaw); sy = math.sin(self.yaw)
        cx = math.cos(self.pitch); sx = math.sin(self.pitch)
        m = self.model
        m[0] = cy; m[1] = 0.0; m[2] = -sy; m[3] = 0.0
        m[4] = sy * sx; m[5] = cx; m[6] = cy * sx; m[7] = 0.0
        m[8] = sy * cx; m[9] = -sx; m[10] = cy * cx; m[11] = 0.0
        m[12] = 0.0; m[13] = 0.0; m[14] = 0.0; m[15] = 1.0

        o = self.out
        ax = self.ax; ay = self.ay; az = self.az; aph = self.aph; asp = self.asp; asz = self.asz; ahue = self.ahue
        n = 0
        for i in range(AMBIENT):
            y = ay[i] + asp[i] * dt
            if y > 6.5:
                y -= 13.0
            ay[i] = y
            ph = aph[i]
            x = ax[i] + sin(t * 0.7 + ph) * 0.25 * dt
            ax[i] = x
            tw = 0.55 + 0.45 * sin(t * 3.0 + ph * 2.0)
            h = ahue[i]
            j = n * PF
            o[j] = x; o[j + 1] = y; o[j + 2] = az[i]
            o[j + 3] = asz[i]
            o[j + 4] = 1.0; o[j + 5] = 0.8 + 0.2 * h; o[j + 6] = 0.45 + 0.5 * h
            o[j + 7] = tw
            n += 1

        slot_life = self.slot_life
        flife = self.flife
        for s in range(MAX_FW):
            if slot_life[s] <= 0.0:
                continue
            slot_life[s] -= dt
            for k in range(BURST):
                i = s * BURST + k
                if flife[i] <= 0.0:
                    continue
                flife[i] -= dt
                self.fvy[i] -= 2.4 * dt
                drag = 1.0 - 0.6 * dt
                self.fvx[i] *= drag; self.fvy[i] *= drag; self.fvz[i] *= drag
                self.fx[i] += self.fvx[i] * dt
                self.fy[i] += self.fvy[i] * dt
                self.fz[i] += self.fvz[i] * dt
                if flife[i] <= 0.0:
                    continue
                a = flife[i] / self.fmax[i]
                j = n * PF
                o[j] = self.fx[i]; o[j + 1] = self.fy[i]; o[j + 2] = self.fz[i]
                o[j + 3] = 0.12 + 0.1 * a
                o[j + 4] = self.fcr[i]; o[j + 5] = self.fcg[i]; o[j + 6] = self.fcb[i]
                o[j + 7] = a
                n += 1
        self.count = n
        return n


scene = Scene()
