/* Pendulum: H = p^2/2 - cos(theta)   (units m = l = g = 1, small-swing period 2 pi).
   Linearised version: H = p^2/2 + theta^2/2 (restoring torque proportional to theta).
   Integrator: 4th-order Yoshida composition of leapfrog steps. It is symplectic
   (keeps phase-space area) and time-symmetric (reversing p retraces the motion). */
(function () {
  "use strict";
  var PSL = window.PSL;
  var N = 5000, SEED = 20261201, RATE = 3, HMAX = 0.05, PW = 3.2;   // PW: momentum half-window
  var T0 = 2 * Math.PI;                      // small-swing period
  var GRID = [32, 24];
  var CB = Math.cbrt(2), W1 = 1 / (2 - CB), W0 = -CB / (2 - CB);   // Yoshida weights
  var PRESETS = {
    small: { th: 0.5, p: 0, r: 0.16 },
    big: { th: 2.2, p: 0, r: 0.25 },
    sep: { th: 0, p: 2.0, r: 0.25 }
  };

  function force(th, lin) { return lin ? -th : -Math.sin(th); }
  function energy(th, p, lin) { return lin ? 0.5 * p * p + 0.5 * th * th : 0.5 * p * p - Math.cos(th); }

  // One leapfrog (kick-drift-kick) step of length h for all copies.
  function leapfrog(th, p, n, h, lin) {
    for (var i = 0; i < n; i++) {
      var q = p[i] + 0.5 * h * force(th[i], lin);
      var a = th[i] + h * q;
      p[i] = q + 0.5 * h * force(a, lin);
      th[i] = a;
    }
  }
  // Advance by time dt (any sign) with Yoshida steps no longer than HMAX.
  function evolve(th, p, n, dt, lin) {
    var k = Math.max(1, Math.ceil(Math.abs(dt) / HMAX)), h = dt / k;
    for (var s = 0; s < k; s++) {
      leapfrog(th, p, n, W1 * h, lin);
      leapfrog(th, p, n, W0 * h, lin);
      leapfrog(th, p, n, W1 * h, lin);
    }
    if (!lin) for (var i = 0; i < n; i++) th[i] = PSL.wrap(th[i] + Math.PI, 2 * Math.PI) - Math.PI;
  }

  function Pendulum() {}

  Pendulum.prototype.lin = function () { return this.p.model === "lin"; };

  Pendulum.prototype.reset = function () {
    var c = PRESETS[this.p.preset], rnd = PSL.rng(SEED), ths = [], ps = [];
    for (var i = 0; i < N; i++) {
      var r = c.r * Math.sqrt(rnd()), a = 2 * Math.PI * rnd();
      ths.push(c.th + r * Math.cos(a)); ps.push(c.p + r * Math.sin(a));
    }
    this.load(ths, ps);
  };

  Pendulum.prototype.load = function (ths, ps) {
    var n = ths.length, lin = this.lin(), i, e, lo = Infinity, hi = -Infinity;
    this.n = n;
    this.th = new Float64Array(ths); this.q = new Float64Array(ps);
    this.E = new Float64Array(n);
    for (i = 0; i < n; i++) {
      e = energy(this.th[i], this.q[i], lin); this.E[i] = e;
      lo = Math.min(lo, e); hi = Math.max(hi, e);
    }
    if (hi - lo < 1e-9) hi = lo + 1e-9;
    this.bins = new Uint8Array(n);
    for (i = 0; i < n; i++) this.bins[i] = PSL.bin(this.E[i], lo, hi);
    this.ord = PSL.drawOrder(this.bins);
    this.box = { x0: -Math.PI, x1: Math.PI, y0: -PW, y1: PW };
    this.view = { x0: -Math.PI, x1: Math.PI, y0: -1.03 * PW, y1: 1.03 * PW };
    this.ent = new PSL.EntropyTracker(this.box, GRID[0], GRID[1]);
    // copies drawn in real space: an even sample of the cloud
    this.show = [];
    for (i = 0; i < 48; i++) this.show.push(Math.floor((i + 0.5) * n / 48));
    this.t = 0;
    this.ent.update(0, this.th, this.q, n);
  };

  Pendulum.prototype.advance = function (dt) {
    var h = dt * RATE;
    evolve(this.th, this.q, this.n, h, this.lin());
    this.t += h;
    this.ent.update(this.t, this.th, this.q, this.n);
  };

  Pendulum.prototype.reverse = function () {
    for (var i = 0; i < this.n; i++) this.q[i] = -this.q[i];
    return "Velocities reversed at t = " + (this.t / T0).toFixed(2) + " T₀";
  };

  // A drawn set keeps only copies that stay inside the plotted window
  // (pendulum: energy below the window top at theta = 0; linear: inside the circle of radius pi).
  Pendulum.prototype.drawSet = function (xa, xb, pa, pb) {
    xa = Math.max(-Math.PI, xa); xb = Math.min(Math.PI, xb); pa = Math.max(-PW, pa); pb = Math.min(PW, pb);
    if (xb - xa < 0.01 || pb - pa < 0.01) return;
    var lin = this.lin(), emax = lin ? 0.5 * Math.PI * Math.PI * 0.98 : 0.5 * PW * PW - 1;
    var rnd = PSL.rng(SEED + 99), ths = [], ps = [], tries = 0;
    while (ths.length < N && tries < 40 * N) {
      tries++;
      var a = xa + (xb - xa) * rnd(), b = pa + (pb - pa) * rnd();
      if (energy(a, b, lin) <= emax) { ths.push(a); ps.push(b); }
    }
    if (ths.length < N) return;              // the rectangle lies outside the allowed energies
    this.load(ths, ps);
  };

  Pendulum.prototype.nearest = function (P, px, py) {
    var best = -1, bd = 144;
    for (var i = 0; i < this.n; i++) {
      var dx = P.X(this.th[i]) - px, dy = P.Y(this.q[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  // --------------------------------------------------------------- drawing
  Pendulum.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, cx = W / 2, cy = H / 2, l = Math.min(W, H) * 0.38, i, k;
    g.save();
    g.strokeStyle = T.grid; g.lineWidth = 1.5; g.setLineDash([3, 5]);
    g.beginPath(); g.arc(cx, cy, l, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    g.lineWidth = 1;
    for (k = 0; k < this.show.length; k++) {
      i = this.show[k];
      var bx = cx + l * Math.sin(this.th[i]), by = cy + l * Math.cos(this.th[i]);
      g.strokeStyle = PSL.alpha(T["ink-3"], 0.35);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(bx, by); g.stroke();
      g.fillStyle = T.div[this.bins[i]];
      g.beginPath(); g.arc(bx, by, 4.5, 0, 2 * Math.PI); g.fill();
    }
    if (this.sel >= 0) {
      var sx = cx + l * Math.sin(this.th[this.sel]), sy = cy + l * Math.cos(this.th[this.sel]);
      g.strokeStyle = T.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(sx, sy); g.stroke();
      PSL.marker(g, sx, sy);
    }
    g.fillStyle = T.ink;
    g.beginPath(); g.arc(cx, cy, 4, 0, 2 * Math.PI); g.fill();
    // gravity
    g.strokeStyle = T["ink-3"]; g.fillStyle = T["ink-3"]; g.lineWidth = 1.4;
    var gx = W - 26, gy = 18;
    g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx, gy + 26); g.stroke();
    g.beginPath(); g.moveTo(gx, gy + 32); g.lineTo(gx - 4.5, gy + 24); g.lineTo(gx + 4.5, gy + 24); g.closePath(); g.fill();
    PSL.rich(g, [["g", 1]], gx - 10, gy + 14, "right", 12);
    g.restore();
  };

  function contour(g, P, E, lin) {           // one energy level as a closed curve
    var k, th, p, M = 160;
    g.beginPath();
    if (lin) {
      var r = Math.sqrt(2 * E);
      for (k = 0; k <= M; k++) { var a = 2 * Math.PI * k / M; th = r * Math.cos(a); p = r * Math.sin(a); if (k) g.lineTo(P.X(th), P.Y(p)); else g.moveTo(P.X(th), P.Y(p)); }
    } else if (E < 1) {
      var tm = Math.acos(-E);
      for (k = 0; k <= 2 * M; k++) {
        var s = k <= M ? -1 + 2 * k / M : 1 - 2 * (k - M) / M;   // -1 -> 1 -> -1
        th = tm * Math.sin(0.5 * Math.PI * s);
        p = Math.sqrt(Math.max(0, 2 * (E + Math.cos(th)))) * (k <= M ? 1 : -1);
        if (k) g.lineTo(P.X(th), P.Y(p)); else g.moveTo(P.X(th), P.Y(p));
      }
    } else {
      [1, -1].forEach(function (sg) {
        for (k = 0; k <= M; k++) {
          th = -Math.PI + 2 * Math.PI * k / M;
          p = sg * Math.sqrt(Math.max(0, 2 * (E + Math.cos(th))));
          if (k) g.lineTo(P.X(th), P.Y(p)); else g.moveTo(P.X(th), P.Y(p));
        }
      });
    }
    g.stroke();
  }

  Pendulum.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, lin = this.lin(), P = new PSL.Plot(W, H, this.view, PSL.phaseMargins(W));
    this.plot = P;
    PSL.axes(g, P, {
      xTicks: [{ v: -Math.PI, label: "−π" }, { v: -Math.PI / 2, label: "−π/2" }, { v: 0, label: "0" }, { v: Math.PI / 2, label: "π/2" }, { v: Math.PI, label: "π" }],
      xLabel: [["angle ", 0], ["θ", 1]], yLabel: [["angular momentum ", 0], ["p", 1]], grid: false
    });
    g.save(); P.clip(g);
    g.strokeStyle = PSL.alpha(T["ink-3"], 0.28); g.lineWidth = 1;
    (lin ? [0.3, 1, 2, 3, 4.2] : [-0.6, 0, 0.5, 1.6, 2.6, 3.8]).forEach(function (E) { contour(g, P, E, lin); });
    if (!lin) {                              // separatrix: the swing that just reaches the top
      g.strokeStyle = PSL.alpha(T["ink-2"], 0.7); g.lineWidth = 1.3; g.setLineDash([6, 4]);
      contour(g, P, 1, false); g.setLineDash([]);
    }
    if (this.p.coarse) this.ent.drawCells(g, P);
    PSL.dots(g, P, this.th, this.q, this.ord, T.div, PSL.dotSize(W), this.p.coarse ? 0.3 : 1);
    g.restore();
    if (this.sel >= 0) PSL.marker(g, P.X(this.th[this.sel]), P.Y(this.q[this.sel]));
  };

  Pendulum.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, e = this.ent, tEnd = e.ts.length ? e.ts[e.ts.length - 1] : 0, lo = 0, hi = 0, i;
    for (i = 0; i < e.ss.length; i++) { lo = Math.min(lo, e.ss[i]); hi = Math.max(hi, e.ss[i]); }
    var xs = e.ts.map(function (t) { return t / T0; });
    PSL.lineChart(g, W, H, {
      x0: 0, x1: PSL.niceMax(Math.max(5, tEnd / T0)), y0: Math.min(0, lo * 1.1), y1: PSL.niceMax(Math.max(0.5, hi * 1.1)),
      xLabel: [["time ", 0], ["t", 1], [" / ", 0], ["T", 1], ["0", 2]], yLabel: [["Δ", 0], ["S", 1], [" / ", 0], ["k", 1], ["B", 2]],
      series: [{ xs: xs, ys: e.ss, color: T.s1 }],
      hoverX: function (t) { return "t = " + t.toFixed(2) + " T₀"; }
    }, hover);
  };

  Pendulum.prototype.readouts = function () {
    var r = [["Coarse-grained entropy change Δ<i>S</i>/<i>k</i><sub>B</sub>", this.ent.now.toFixed(3)]];
    if (!this.lin()) {
      var over = 0;
      for (var i = 0; i < this.n; i++) if (this.E[i] > 1) over++;
      r.unshift(["Copies going over the top", (100 * over / this.n).toFixed(1) + " %"]);
    }
    return r;
  };

  Pendulum.prototype.clock = function () { return "t = " + (this.t / T0).toFixed(2) + " T₀"; };

  PSL.test.pendulum = { evolve: evolve, energy: energy, HMAX: HMAX };

  PSL.register({
    id: "pendulum",
    group: "ensemble",
    title: "Pendulum",
    subtitle: "Big swings take longer, so the cloud winds up",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 5h18" stroke-linecap="round"/><path d="M17 5 24 22"/><circle cx="24.5" cy="23.5" r="3.6" fill="currentColor" stroke="none"/><path d="M9 21a10 10 0 0 0 6 6" stroke-dasharray="2 2.5"/></svg>',
    blurb: "Copies of one pendulum start almost together. Big swings take longer than small ones, so the cloud winds into a thin spiral.",
    realTitle: "Real space",
    realNote: "48 of the copies",
    phaseTitle: "Phase space",
    phaseNote: "colour: <span class=\"key\"></span> energy, low to high",
    drawHint: "Drag on the phase plot to draw your own starting set. Click a dot to follow that copy. Dashed curve: the swing that just reaches the top.",
    physics: "physics/pendulum.md",
    tryThis: [
      "Start with “Big swings”: blue (low-energy) copies run ahead of red ones and the cloud winds into a spiral.",
      "Switch to the linearised pendulum: every copy has the same period, so the cloud just turns round.",
      "Try “Across the separatrix”: some copies swing, others spin over the top, leaving the plot on one side and returning on the other."
    ],
    params: [
      { id: "model", type: "choice", label: "Force", value: "pend", reset: true, options: [
        { v: "pend", label: "Pendulum: sin θ" },
        { v: "lin", label: "Linearised: θ" }
      ] },
      { id: "preset", type: "choice", label: "Starting set", value: "big", reset: true, options: [
        { v: "small", label: "Small swings" },
        { v: "big", label: "Big swings" },
        { v: "sep", label: "Across the separatrix" }
      ] },
      { id: "coarse", type: "toggle", label: "Coarse-grained view", value: false }
    ],
    create: function () { return new Pendulum(); }
  });
})();
