"""Physics checks for Phase Space Lab.

Runs the lab's own JavaScript in Chrome (headless) and compares it with
independent calculations in Python (numpy, scipy). One line per check.

Usage:  python verify/verify_physics.py
Needs:  pip install playwright numpy scipy, and Google Chrome.
"""
import math
import pathlib
import sys

import numpy as np
from playwright.sync_api import sync_playwright
from scipy.integrate import solve_ivp
from scipy.stats import kstest

ROOT = pathlib.Path(__file__).resolve().parents[1]
RESULTS = []

MAKE = """([sid, params]) => {
  const def = PSL.systems.find(s => s.id === sid);
  const sim = def.create(); sim.p = {};
  def.params.forEach(pd => sim.p[pd.id] = pd.value);
  Object.assign(sim.p, params); sim.sel = -1; sim.reset();
  window.__sim = sim;
}"""


def check(name, ok, detail):
    RESULTS.append(bool(ok))
    print(("PASS  " if ok else "FAIL  ") + name + "  |  " + detail, flush=True)


def arr(page, expr):
    return np.array(page.evaluate(f"Array.from({expr})"), dtype=float)


def periodic_diff(a, b, period):
    return (a - b + period / 2) % period - period / 2


def coarse_entropy(xs, ys, box, nx, ny):
    """Independent re-implementation of the lab's coarse-grained entropy."""
    x0, x1, y0, y1 = box
    cx = np.floor((xs - x0) * nx / (x1 - x0)).astype(int)
    cy = np.floor((ys - y0) * ny / (y1 - y0)).astype(int)
    ok = (cx >= 0) & (cx < nx) & (cy >= 0) & (cy < ny)
    counts = np.bincount(cy[ok] * nx + cx[ok], minlength=nx * ny)
    P = counts[counts > 0] / ok.sum()
    a = (x1 - x0) * (y1 - y0) / (nx * ny)
    return -np.sum(P * np.log(P / a))


# ---------------------------------------------------------------------------- ring
def ring(page):
    page.evaluate(MAKE, ["ring", {"preset": "A"}])
    x0, p0 = arr(page, "__sim.x"), arr(page, "__sim.q")
    page.evaluate("for (let k = 0; k < 1500; k++) __sim.advance(1/60)")
    t = page.evaluate("__sim.t")
    x = arr(page, "__sim.x")
    err = np.max(np.abs(periodic_diff(x, np.mod(x0 + p0 * t, 1.0), 1.0)))
    check("ring: positions equal (x0 + p t) mod L", err < 1e-12, f"t = {t:.2f}, max error {err:.1e}")
    page.evaluate("__sim.reverse(); for (let k = 0; k < 1500; k++) __sim.advance(1/60)")
    x, q = arr(page, "__sim.x"), arr(page, "__sim.q")
    err = np.max(np.abs(periodic_diff(x, x0, 1.0)))
    check("ring: reversing all velocities brings every copy back", err < 1e-12 and np.all(q == -p0),
          f"after t forwards and t back: max distance from start {err:.1e}")

    for preset in ("A", "B", "M"):
        page.evaluate(MAKE, ["ring", {"preset": preset}])
        x0, p0 = arr(page, "__sim.x"), arr(page, "__sim.q")
        S0 = coarse_entropy(x0, p0, (0, 1, -1, 1), 16, 16)
        page.evaluate("__sim.advance(750)")          # one exact step to t = 300
        x, q = arr(page, "__sim.x"), arr(page, "__sim.q")
        dS_py = coarse_entropy(x, q, (0, 1, -1, 1), 16, 16) - S0
        dS_js = page.evaluate("__sim.ent.now")
        check(f"ring {preset}: coarse-grained entropy matches an independent count", abs(dS_py - dS_js) < 1e-12,
              f"JS {dS_js:.6f}, Python {dS_py:.6f}")
        check(f"ring {preset}: coarse-grained entropy rises by about ln 2", abs(dS_js - math.log(2)) < 0.03,
              f"dS = {dS_js:.4f} at t = 300, ln 2 = {math.log(2):.4f} (finite-sample bias ~ -0.006)")
        k = np.mean(x < 0.5)
        check(f"ring {preset}: half of the copies end up in each half", abs(k - 0.5) < 0.03, f"fraction with x < L/2: {k:.3f}")


# ----------------------------------------------------------------------------- box
def box_event(x, v, t, Q=1.0):
    """Independent solver: move wall to wall, flipping v at each hit."""
    left, hits = t, 0
    while True:
        if v == 0:
            return x, v, hits
        tw = (Q - x) / v if v > 0 else (-Q - x) / v
        if tw >= left:
            return x + v * left, v, hits
        x, v, left, hits = (Q if v > 0 else -Q), -v, left - tw, hits + 1


def box(page):
    for preset in ("cloud", "kardar"):
        page.evaluate(MAKE, ["box", {"preset": preset}])
        x0, p0 = arr(page, "__sim.x"), arr(page, "__sim.px")
        page.evaluate("for (let k = 0; k < 400; k++) __sim.advance(1/3)")     # t = 40
        t = page.evaluate("__sim.t")
        x, p, hits = arr(page, "__sim.x"), arr(page, "__sim.px"), arr(page, "__sim.hits")
        ref = [box_event(a, b, t) for a, b in zip(x0, p0)]
        ex = np.max(np.abs(x - np.array([r[0] for r in ref])))
        ep = np.max(np.abs(p - np.array([r[1] for r in ref])))
        eh = np.max(np.abs(hits - np.array([r[2] for r in ref])))
        check(f"box {preset}: positions and momenta match a wall-to-wall solver", ex < 1e-9 and ep == 0 and eh == 0,
              f"t = {t:.1f}, up to {int(hits.max())} wall hits; max |dx| {ex:.1e}, |dp| {ep:.0e}, hit-count mismatch {int(eh)}")
        x2 = np.mean(x ** 2)
        if preset == "kardar":
            check("box kardar: <x^2> spreads to Q^2/3 (uniform in the box)", abs(x2 - 1 / 3) < 0.02,
                  f"<x^2> = {x2:.4f} at t = {t:.0f}, Q^2/3 = 0.3333")
        page.evaluate("__sim.reverse(); for (let k = 0; k < 400; k++) __sim.advance(1/3)")
        x = arr(page, "__sim.x")
        err = np.max(np.abs(x - x0))
        check(f"box {preset}: reversing all velocities brings every copy back", err < 1e-9, f"max distance from start {err:.1e}")


# ------------------------------------------------------------------------ pendulum
def pendulum(page):
    rng = np.random.default_rng(1)
    th0 = np.concatenate([rng.uniform(-2.8, 2.8, 12), [0.0, 0.0, 0.0]])
    p0 = np.concatenate([rng.uniform(-1.5, 1.5, 12), [1.9, 2.1, 2.6]])  # last three near/over the separatrix
    T = 60.0
    for lin in (False, True):
        out = page.evaluate("""([th, p, T, lin]) => {
            const a = Float64Array.from(th), b = Float64Array.from(p), n = a.length, E0 = [];
            for (let i = 0; i < n; i++) E0.push(PSL.test.pendulum.energy(a[i], b[i], lin));
            let dE = 0;
            for (let k = 0; k < 1200; k++) {               // 1200 frames of 0.05 = T
              PSL.test.pendulum.evolve(a, b, n, T / 1200, lin);
              for (let i = 0; i < n; i++) dE = Math.max(dE, Math.abs(PSL.test.pendulum.energy(a[i], b[i], lin) - E0[i]));
            }
            return [Array.from(a), Array.from(b), dE];
        }""", [th0.tolist(), p0.tolist(), T, lin])
        th, p, dE = np.array(out[0]), np.array(out[1]), out[2]
        if lin:
            th_ref = th0 * np.cos(T) + p0 * np.sin(T)
            p_ref = -th0 * np.sin(T) + p0 * np.cos(T)
            err_th = np.max(np.abs(th - th_ref))
        else:
            th_ref, p_ref = [], []
            for a, b in zip(th0, p0):
                s = solve_ivp(lambda t, y: [y[1], -math.sin(y[0])], (0, T), [a, b], method="DOP853", rtol=1e-12, atol=1e-12)
                th_ref.append(s.y[0, -1]); p_ref.append(s.y[1, -1])
            th_ref, p_ref = np.array(th_ref), np.array(p_ref)
            err_th = np.max(np.abs(periodic_diff(th, th_ref, 2 * math.pi)))
        err_p = np.max(np.abs(p - p_ref))
        name = "linearised" if lin else "pendulum"
        ref = "the exact cos/sin solution" if lin else "scipy DOP853 (rtol 1e-12)"
        check(f"{name}: integrator matches {ref}", err_th < 2e-4 and err_p < 2e-4,
              f"after t = {T:.0f} (~{T / (2 * math.pi):.1f} periods): max |d theta| {err_th:.1e}, |dp| {err_p:.1e}")
        check(f"{name}: energy is kept", dE < 1e-5, f"largest energy error during the run {dE:.1e}")

    # reversibility and area (Jacobian determinant) of the lab's integrator
    out = page.evaluate("""() => {
        const ev = PSL.test.pendulum.evolve, T = 30, steps = 600;
        const a = Float64Array.from([2.0, 0.4, -1.1]), b = Float64Array.from([0.3, 1.2, -1.7]);
        const a0 = Float64Array.from(a), b0 = Float64Array.from(b);
        for (let k = 0; k < steps; k++) ev(a, b, 3, T / steps, false);
        for (let i = 0; i < 3; i++) b[i] = -b[i];
        for (let k = 0; k < steps; k++) ev(a, b, 3, T / steps, false);
        let back = 0;
        for (let i = 0; i < 3; i++) back = Math.max(back, Math.abs(a[i] - a0[i]), Math.abs(-b[i] - b0[i]));
        const h = 1e-6, base = [2.0, 0.3];
        const pts = [[base[0] + h, base[1]], [base[0] - h, base[1]], [base[0], base[1] + h], [base[0], base[1] - h]];
        const A = Float64Array.from(pts.map(q => q[0])), B = Float64Array.from(pts.map(q => q[1]));
        for (let k = 0; k < steps; k++) ev(A, B, 4, T / steps, false);
        const dth = (u, v) => { let d = u - v; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return d; };
        const J11 = dth(A[0], A[1]) / (2 * h), J21 = (B[0] - B[1]) / (2 * h);
        const J12 = dth(A[2], A[3]) / (2 * h), J22 = (B[2] - B[3]) / (2 * h);
        return [back, J11 * J22 - J12 * J21, Math.hypot(J11, J12, J21, J22)];
    }""")
    check("pendulum: reversing p retraces the motion", out[0] < 1e-10, f"after t = 30 forwards and 30 back: max error {out[0]:.1e}")
    check("pendulum: phase-space area is kept (Jacobian determinant = 1)", abs(out[1] - 1) < 1e-4,
          f"det J = {out[1]:.7f} after t = 30 (the map stretches by {out[2]:.0f})")


# ---------------------------------------------------------------------- kicked rotor
def rotor(page):
    rng = np.random.default_rng(2)
    th0, p0, K = rng.uniform(0, 2 * math.pi, 50), rng.uniform(-math.pi, math.pi, 50), 1.5
    th, p = page.evaluate("""([th, p, K]) => {
        const a = Float64Array.from(th), b = Float64Array.from(p);
        for (let k = 0; k < 15; k++) PSL.test.rotor.forward(a, b, a.length, K);
        return [Array.from(a), Array.from(b)];
    }""", [th0.tolist(), p0.tolist(), K])
    a, b = th0.copy(), p0.copy()
    for _ in range(15):
        b = (b + K * np.sin(a) + math.pi) % (2 * math.pi) - math.pi
        a = a % (2 * math.pi)
        a = (a + b) % (2 * math.pi)
    e1 = np.max(np.abs(periodic_diff(np.array(th), a, 2 * math.pi)))
    e2 = np.max(np.abs(periodic_diff(np.array(p), b, 2 * math.pi)))
    check("kicked rotor: 15 kicks match an independent standard map", max(e1, e2) < 1e-9, f"max difference {max(e1, e2):.1e}")

    det = page.evaluate("""() => {
        const f = PSL.test.rotor.forward, h = 1e-7, K = 2.3, t = 1.1, q = 0.7;
        const A = Float64Array.from([t + h, t - h, t, t]), B = Float64Array.from([q, q, q + h, q - h]);
        f(A, B, 4, K);
        return ((A[0] - A[1]) * (B[2] - B[3]) - (A[2] - A[3]) * (B[0] - B[1])) / (4 * h * h);
    }""")
    check("kicked rotor: one kick keeps phase-space area (det J = 1)", abs(det - 1) < 1e-6, f"det J = {det:.8f}")

    page.evaluate(MAKE, ["rotor", {"preset": "rect", "K": 0}])
    th0r, p0r = arr(page, "__sim.th"), arr(page, "__sim.q")
    page.evaluate("for (let i = 0; i < 25; i++) __sim.step()")
    th = arr(page, "__sim.th")
    e = np.max(np.abs(periodic_diff(th, (th0r + 25 * p0r) % (2 * math.pi), 2 * math.pi)))
    check("kicked rotor: K = 0 is the free rotor (the Ring seen once per kick)", e < 1e-12, f"max difference after 25 kicks {e:.1e}")

    for preset, n, test, claim in (("island", 100, lambda d: d < 1e-12, "comes back"),
                                   ("chaos", 100, lambda d: d > 0.1, "does not come back")):
        page.evaluate(MAKE, ["rotor", {"preset": preset, "K": 1.5}])
        d = page.evaluate(f"(() => {{ for (let i = 0; i < {n}; i++) __sim.step(); __sim.reverse(); for (let i = 0; i < {n}; i++) __sim.step(); return __sim.returnError(); }})()")
        check(f"kicked rotor: cloud in the {preset} {claim} after {n} kicks forwards and back (K = 1.5)", test(d),
              f"mean distance from the start {d:.1e} (cloud radius 0.1 or more)")


# ---------------------------------------------------------------------- bouncing ball
G = 9.81


def ball_ivp(y, v, t, e, k=0.0):
    """Independent solver: scipy integration between impacts, located by events."""
    def rhs(_, s):
        return [s[1], -G - k * s[1] * abs(s[1])]

    def hit(_, s):
        return s[0]
    hit.terminal, hit.direction = True, -1
    now, hits = 0.0, 0
    while now < t:
        sol = solve_ivp(rhs, (now, t), [y, v], method="DOP853", rtol=1e-12, atol=1e-13, events=hit)
        if sol.status == 1:
            now = sol.t_events[0][0]
            y, v, hits = 0.0, -e * sol.y_events[0][0][1], hits + 1
        else:
            return sol.y[0, -1], sol.y[1, -1], hits
    return y, v, hits


def ball(page):
    rng = np.random.default_rng(3)
    y0, v0 = rng.uniform(0.2, 0.9, 12), rng.uniform(-2, 2, 12)
    for k in (0.0, 0.3):
        T, e = 1.6, 0.8
        out = page.evaluate("""([ys, vs, T, e, k]) => {
            const r = []; const step = k > 0 ? PSL.test.ball.stepDrag : PSL.test.ball.stepFlat;
            for (let i = 0; i < ys.length; i++) {
              const s = {y: ys[i], v: vs[i]}; let hits = 0;
              for (let n = 0; n < 160; n++) hits += k > 0 ? step(s, T / 160, e, k) : step(s, T / 160, e);
              r.push([s.y, s.v, hits]);
            }
            return r;
        }""", [y0.tolist(), v0.tolist(), T, e, k])
        ref = [ball_ivp(a, b, T, e, k) for a, b in zip(y0, v0)]
        ey = max(abs(o[0] - r[0]) for o, r in zip(out, ref))
        ev = max(abs(o[1] - r[1]) for o, r in zip(out, ref))
        eh = max(abs(o[2] - r[2]) for o, r in zip(out, ref))
        name = "no drag (exact parabolas)" if k == 0 else f"quadratic drag k = {k} (closed-form legs)"
        check(f"bouncing ball, {name}: matches scipy with impact events", ey < 1e-7 and ev < 1e-6 and eh == 0,
              f"t = {T} s, up to {max(o[2] for o in out)} impacts: max |dy| {ey:.1e} m, |dv| {ev:.1e} m/s")

    for e in (0.8, 1.0):
        page.evaluate(MAKE, ["ball", {"e": e, "k": 0}])
        res = page.evaluate("""() => {
            const out = [];
            for (let f = 0; f < 2000 && out.length < 3; f++) {
              __sim.advance(1/240);
              const n = __sim.bhits[0];
              if (__sim.intact && n > 0 && (out.length === 0 || out[out.length - 1][0] < n)) out.push([n, __sim.areaNow]);
            }
            return out;
        }""")
        worst = max(abs(a / e ** (2 * n) - 1) for n, a in res)
        check(f"bouncing ball e = {e}: outline area after n impacts = e^(2n) x start", worst < 2e-3,
              "; ".join(f"n={n}: {a:.5f} vs {e ** (2 * n):.5f}" for n, a in res) + f" (160-point outline)")

    for e, want_back in ((1.0, True), (0.8, False)):
        page.evaluate(MAKE, ["ball", {"e": e, "k": 0}])
        y0b, v0b = arr(page, "__sim.y"), arr(page, "__sim.v")
        page.evaluate("for (let f = 0; f < 120; f++) __sim.advance(1/60); __sim.reverse(); for (let f = 0; f < 120; f++) __sim.advance(1/60);")
        y, v = arr(page, "__sim.y"), arr(page, "__sim.v")
        d = np.max(np.hypot(y - y0b, (-v) - v0b))
        ok = d < 1e-9 if want_back else d > 0.05
        check(f"bouncing ball e = {e}: reversal {'retraces' if want_back else 'does not retrace'} the motion", ok,
              f"max distance from the start (y in m, v in m/s): {d:.1e}")


# -------------------------------------------------------------------------- hard disks
def disks_reference(x, y, vx, vy, r, events):
    """Independent event-driven solver: recompute every pair and wall time at every event."""
    x, y, vx, vy = (np.array(a, dtype=float) for a in (x, y, vx, vy))
    n, t, s2 = len(x), 0.0, 4 * r * r
    for _ in range(events):
        best, kind = math.inf, None
        for i in range(n):
            for comp, (pos, vel) in enumerate(((x, vx), (y, vy))):
                if vel[i] > 0:
                    tw = (1 - r - pos[i]) / vel[i]
                elif vel[i] < 0:
                    tw = (r - pos[i]) / vel[i]
                else:
                    continue
                if tw < best:
                    best, kind = tw, ("wall", i, comp)
            for j in range(i + 1, n):
                dx, dy, dvx, dvy = x[j] - x[i], y[j] - y[i], vx[j] - vx[i], vy[j] - vy[i]
                b = dx * dvx + dy * dvy
                if b >= 0:
                    continue
                v2, d2 = dvx * dvx + dvy * dvy, dx * dx + dy * dy
                disc = b * b - v2 * (d2 - s2)
                if disc < 0:
                    continue
                tc = (d2 - s2) / (-b + math.sqrt(disc))
                if 1e-12 < tc < best:
                    best, kind = tc, ("pair", i, j)
        x += vx * best; y += vy * best; t += best
        if kind[0] == "wall":
            (vx if kind[2] == 0 else vy)[kind[1]] *= -1
        else:
            i, j = kind[1], kind[2]
            dx, dy = x[j] - x[i], y[j] - y[i]
            d = math.hypot(dx, dy)
            nx, ny = dx / d, dy / d
            dvn = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny
            vx[i] += dvn * nx; vy[i] += dvn * ny; vx[j] -= dvn * nx; vy[j] -= dvn * ny
    return t, x, y


def disks(page):
    init = page.evaluate("""() => { const G = new PSL.test.disks.Gas(30, 'same', 7);
        return [Array.from(G.x), Array.from(G.y), Array.from(G.vx), Array.from(G.vy), G.r]; }""")
    # The two codes round differently, and each collision multiplies such differences
    # by roughly 20 (measured: 1e-13 after 2 collisions per disk, 1e-6 after 9). So the
    # comparison stops at 100 events (about 4 collisions per disk). A missed or extra
    # collision would instead show up as a difference of the size of a disk (~0.01).
    t_ref, x_ref, y_ref = disks_reference(*init, events=100)
    out = page.evaluate("""(t) => { const G = new PSL.test.disks.Gas(30, 'same', 7); G.run(t);
        return [Array.from(G.x), Array.from(G.y), G.pairs]; }""", t_ref)
    err = max(np.max(np.abs(np.array(out[0]) - x_ref)), np.max(np.abs(np.array(out[1]) - y_ref)))
    check("hard disks: event bookkeeping matches a brute-force solver (30 disks, 100 events)", err < 1e-9,
          f"max position difference {err:.1e} after {2 * out[2] / 30:.1f} collisions per disk")

    res = page.evaluate("""() => {
        const G = new PSL.test.disks.Gas(400, 'same', 20261203), E0 = G.energy();
        let minGap = Infinity; const speeds = [];
        for (let k = 1; k <= 40; k++) {
          G.run(0.5);
          for (let i = 0; i < G.n; i++) for (let j = i + 1; j < G.n; j++)
            minGap = Math.min(minGap, Math.hypot(G.x[i] - G.x[j], G.y[i] - G.y[j]) / (2 * G.r));
          for (let i = 0; i < G.n; i++) {
            minGap = Math.min(minGap, (G.x[i] - G.r) / G.r + 1, (1 - G.r - G.x[i]) / G.r + 1, (G.y[i] - G.r) / G.r + 1, (1 - G.r - G.y[i]) / G.r + 1);
            if (k > 4) speeds.push(Math.hypot(G.vx[i], G.vy[i]));
          }
        }
        return [Math.abs(G.energy() / E0 - 1), minGap, speeds, 2 * G.pairs / G.n, G.t];
    }""")
    check("hard disks: kinetic energy is kept", res[0] < 1e-12, f"relative change {res[0]:.1e} after {res[3]:.0f} collisions per disk")
    check("hard disks: no two disks overlap, no disk leaves the box", res[1] > 1 - 1e-9,
          f"smallest (distance / diameter) seen: {res[1]:.12f}")
    sp = np.array(res[2])
    sig2 = 0.5                                   # <v^2> = 1 for 'same speed', so k_B T / m = 1/2
    ks = kstest(sp, lambda v: 1 - np.exp(-v ** 2 / (2 * sig2)))
    check("hard disks: speeds follow the 2D Maxwell-Boltzmann law", ks.pvalue > 0.01,
          f"Kolmogorov-Smirnov p = {ks.pvalue:.2f} on {len(sp)} speeds (36 snapshots, t = 2.5 to 20)")

    hs = page.evaluate("""() => { const G = new PSL.test.disks.Gas(400, 'same', 20261203), c = new Uint32Array(32), out = [];
        for (let k = 0; k < 200; k++) { G.run(0.1); if (k >= 20) out.push(G.histogram(3.6, c)); } return out; }""")
    heq = -math.log(2 * math.pi * 0.5) - 1
    check("hard disks: H settles at the Maxwell-Boltzmann value", abs(np.mean(hs) - heq) < 0.05,
          f"mean H over t = 2 to 20: {np.mean(hs):.3f} (sd {np.std(hs):.3f}); H_MB = {heq:.3f}")

    for target, back in ((3, True), (20, False)):
        r = page.evaluate("""(target) => { const G = new PSL.test.disks.Gas(400, 'same', 20261203);
            const x0 = Float64Array.from(G.x), y0 = Float64Array.from(G.y), c = new Uint32Array(32), H0 = G.histogram(3.6, c);
            while (2 * G.pairs / G.n < target) G.run(0.001);
            const t1 = G.t; G.reverse(); G.run(t1);
            let s = 0; for (let i = 0; i < G.n; i++) s += Math.hypot(G.x[i] - x0[i], G.y[i] - y0[i]);
            return [s / G.n, H0, G.histogram(3.6, c)]; }""", target)
        ok = (r[0] < 1e-9 and abs(r[2] - r[1]) < 1e-6) if back else (r[0] > 0.05 and r[2] < heq + 0.3)
        check(f"hard disks: reversing after {target} collisions per disk {'brings the gas back' if back else 'no longer works'}", ok,
              f"mean position error {r[0]:.1e}; H at start {r[1]:.2f}, after the return {r[2]:.2f}")


# ---------------------------------------------------------------------------- kac ring
def kac(page):
    for n, mu, want in ((200, 0.1, "even"), (210, 0.1, "odd")):
        r = page.evaluate("""([n, mu]) => {
            const def = PSL.systems.find(s => s.id === 'kac'), k = def.create();
            k.p = {n: n, mu: mu, shuffle: false}; k.reset();
            const c0 = Array.from(k.c); const at = {};
            for (let s = 1; s <= 2 * n; s++) { k.commit(1); if (s === n || s === 2 * n) at[s] = Array.from(k.c); }
            const same = (a) => a.every((v, i) => v === c0[i]);
            const flipped = (a) => a.every((v, i) => v === 1 - c0[i]);
            return [k.M, same(at[n]), flipped(at[n]), same(at[2 * n])];
        }""", [n, mu])
        M, sameN, flipN, same2N = r
        ok = same2N and (sameN if M % 2 == 0 else flipN)
        check(f"kac ring N = {n}, M = {M} ({want}): exact return", ok,
              f"after N steps: {'back' if sameN else 'all flipped' if flipN else 'neither'}; after 2N: {'back' if same2N else 'not back'}")

    r = page.evaluate("""() => {
        const def = PSL.systems.find(s => s.id === 'kac'), k = def.create();
        k.p = {n: 200, mu: 0.1, shuffle: false}; k.reset();
        const c0 = Array.from(k.c);
        for (let f = 0; f < 773; f++) k.advance(0.01);      // 77.3 steps
        k.reverse();
        for (let f = 0; f < 773; f++) k.advance(0.01);
        return [k.k, k.f, Array.from(k.c).every((v, i) => v === c0[i])];
    }""")
    check("kac ring: reversing mid-step retraces exactly", abs(r[0]) == 0 and r[1] < 1e-9 and r[2],
          f"back at step {r[0]} (fraction {r[1]:.1e}), colours identical: {r[2]}")

    n, mu, seeds, tmax = 2000, 0.05, 40, 30
    D = np.array(page.evaluate("""([n, mu, seeds, tmax]) => {
        const def = PSL.systems.find(s => s.id === 'kac'), all = [];
        for (let s = 0; s < seeds; s++) {
          const k = def.create(); k.p = {n: n, mu: mu, shuffle: false}; k.reset();
          k.rnd = PSL.rng(1000 + s); k.placeMarkers();
          const d = [k.delta()];
          for (let t = 1; t <= tmax; t++) { k.commit(1); d.push(k.delta()); }
          all.push(d);
        }
        return all;
    }""", [n, mu, seeds, tmax]))
    mean, se = D.mean(axis=0), D.std(axis=0, ddof=1) / math.sqrt(seeds) + 1e-12
    pred = (1 - 2 * mu) ** np.arange(tmax + 1)
    z = np.max(np.abs(mean - pred) / se)
    check("kac ring: averaged over marker layouts, the colour difference follows (1 - 2 mu)^t", z < 4.5,
          f"N = {n}, mu = {mu}, {seeds} layouts, t <= {tmax}: largest deviation {z:.1f} standard errors")

    r = page.evaluate("""() => {
        const def = PSL.systems.find(s => s.id === 'kac'), k = def.create();
        k.p = {n: 200, mu: 0.1, shuffle: true}; k.reset();
        for (let s = 0; s < 200; s++) k.commit(1);
        return k.delta();
    }""")
    check("kac ring with re-drawn markers: no return after N steps", abs(r) < 0.3, f"colour difference at step N: {r:.3f} (fixed markers would give 1)")


def main() -> int:
    url = (ROOT / "index.html").as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("window.PSL && PSL.app")
        page.evaluate("PSL.app.pause()")
        for part in (ring, box, pendulum, rotor, ball, disks, kac):
            part(page)
        check("no JavaScript errors during the checks", not errors, "; ".join(errors) or "none")
        browser.close()
    print(f"\n{sum(RESULTS)} of {len(RESULTS)} checks passed")
    return 0 if all(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
