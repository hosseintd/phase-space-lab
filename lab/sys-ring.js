/* Ring: free particles in a periodic box (equivalently, beads on a ring).
   Exact motion: x <- (x + p dt / m) mod L, p constant. Units m = L = p_max = 1,
   so t = 1 is the time the fastest copy needs for one lap. */
(function () {
  "use strict";
  var PSL = window.PSL;
  var L = 1, PM = 1, N = 5000, SEED = 20261130, RATE = 0.4;  // RATE: model time per second at 1x
  var GRID = [16, 16];                       // coarse-graining cells over [0,L) x [-PM,PM)
  var SIGMA = 0.35;                          // Maxwell preset: momentum spread (cut at |p| = PM)

  function Ring() {}

  Ring.prototype.reset = function () {
    var pr = this.p.preset, rnd = PSL.rng(SEED + pr.charCodeAt(0)), xs = [], ps = [], i, v;
    for (i = 0; i < N; i++) {
      xs.push(0.5 * L * rnd());
      if (pr === "A") ps.push(PM * rnd());
      else if (pr === "B") ps.push(PM * (2 * rnd() - 1));
      else {
        do { v = SIGMA * PSL.gauss(rnd); } while (Math.abs(v) >= PM);
        ps.push(v);
      }
    }
    this.custom = false;
    this.load(xs, ps);
  };

  Ring.prototype.load = function (xs, ps) {
    var n = xs.length, i, rnd = PSL.rng(SEED ^ 0x5bd1e995);
    this.n = n;
    this.x = new Float64Array(xs);
    this.q = new Float64Array(ps);           // momentum of each copy
    this.jit = new Float32Array(n);          // fixed radial offset in the ring drawing
    this.bins = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      this.jit[i] = rnd() - 0.5;
      this.bins[i] = PSL.bin(this.q[i], -PM, PM);
    }
    this.ord = PSL.drawOrder(this.bins);
    this.box = { x0: 0, x1: L, y0: -PM, y1: PM };
    this.view = { x0: 0, x1: L, y0: -1.06 * PM, y1: 1.06 * PM };
    this.ent = new PSL.EntropyTracker(this.box, GRID[0], GRID[1]);
    this.t = 0; this.revAt = null;
    this.ent.update(0, this.x, this.q, n);
  };

  Ring.prototype.advance = function (dt) {
    var h = dt * RATE, n = this.n, x = this.x, q = this.q;
    for (var i = 0; i < n; i++) x[i] = PSL.wrap(x[i] + q[i] * h, L);
    this.t += h;
    this.ent.update(this.t, x, q, n);
  };

  Ring.prototype.reverse = function () {
    for (var i = 0; i < this.n; i++) this.q[i] = -this.q[i];
    this.revAt = this.t;
    return "Velocities reversed at t = " + this.t.toFixed(2);
  };

  Ring.prototype.drawSet = function (xa, xb, ya, yb) {
    xa = Math.max(0, xa); xb = Math.min(L, xb); ya = Math.max(-PM, ya); yb = Math.min(PM, yb);
    if (xb - xa < 0.005 || yb - ya < 0.005) return;
    var rnd = PSL.rng(SEED + 99), xs = [], ps = [];
    for (var i = 0; i < N; i++) { xs.push(xa + (xb - xa) * rnd()); ps.push(ya + (yb - ya) * rnd()); }
    this.custom = true;
    this.load(xs, ps);
  };

  Ring.prototype.nearest = function (P, px, py) {
    var best = -1, bd = 144;                 // within 12 px
    for (var i = 0; i < this.n; i++) {
      var dx = P.X(this.x[i]) - px, dy = P.Y(this.q[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  // --------------------------------------------------------------- drawing
  // Ring drawing: x = 0 = L at 9 o'clock, x grows clockwise, so the top half
  // of the ring is the interval [0, L/2] read left to right, as in the plot.
  function ringGeom(W, H) {
    var R = Math.min(W * 0.36, H * 0.38);
    return { cx: W / 2, cy: H / 2 + 6, R: R, band: Math.max(12, R * 0.17) };
  }
  function angle(x) { return Math.PI - 2 * Math.PI * x / L; }

  Ring.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, G = ringGeom(W, H), i, k;
    g.save();
    g.strokeStyle = T.grid; g.lineWidth = G.band + 10;
    g.beginPath(); g.arc(G.cx, G.cy, G.R, 0, 2 * Math.PI); g.stroke();
    // copies
    var o = this.ord.order, s = this.ord.segs, size = PSL.dotSize(W);
    for (var j = 0; j < s.length; j += 3) {
      g.fillStyle = T.div[s[j + 2]];
      for (k = s[j]; k < s[j + 1]; k++) {
        i = o[k];
        var a = angle(this.x[i]), r = G.R + this.jit[i] * G.band;
        g.fillRect(G.cx + r * Math.cos(a) - size / 2, G.cy - r * Math.sin(a) - size / 2, size, size);
      }
    }
    // seam x = 0 = L
    g.strokeStyle = T["ink-2"]; g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(G.cx - G.R - G.band / 2 - 7, G.cy); g.lineTo(G.cx - G.R + G.band / 2 + 7, G.cy);
    g.stroke();
    g.fillStyle = T["ink-2"]; g.textBaseline = "middle";
    PSL.rich(g, [["x", 1], [" = 0 = ", 0], ["L", 1]], G.cx - G.R + G.band / 2 + 12, G.cy, "left", 12);
    // direction of motion for p > 0: clockwise arrow over the top
    var ar = G.R + G.band / 2 + 14, a0 = Math.PI * 0.72, a1 = Math.PI * 0.28;
    g.strokeStyle = T["ink-3"]; g.lineWidth = 1.4;
    g.beginPath(); g.arc(G.cx, G.cy, ar, -a0, -a1); g.stroke();
    var ex = G.cx + ar * Math.cos(a1), ey = G.cy - ar * Math.sin(a1);
    g.fillStyle = T["ink-3"];
    g.beginPath();
    g.moveTo(ex + 6 * Math.sin(a1), ey + 6 * Math.cos(a1));
    g.lineTo(ex - 5 * Math.cos(a1) - 3 * Math.sin(a1), ey + 5 * Math.sin(a1) - 3 * Math.cos(a1));
    g.lineTo(ex + 5 * Math.cos(a1) - 3 * Math.sin(a1), ey - 5 * Math.sin(a1) - 3 * Math.cos(a1));
    g.closePath(); g.fill();
    PSL.rich(g, [["p", 1], [" > 0", 0]], G.cx, G.cy - ar - 9, "center", 12);
    if (this.sel >= 0) {
      var as = angle(this.x[this.sel]), rs = G.R + this.jit[this.sel] * G.band;
      PSL.marker(g, G.cx + rs * Math.cos(as), G.cy - rs * Math.sin(as));
    }
    g.restore();
  };

  Ring.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, P = new PSL.Plot(W, H, this.view, PSL.phaseMargins(W));
    this.plot = P;
    PSL.axes(g, P, {
      xTicks: [{ v: 0, label: "0" }, { v: L / 4, label: "L/4" }, { v: L / 2, label: "L/2" }, { v: 3 * L / 4, label: "3L/4" }, { v: L, label: "L" }],
      yTicks: [{ v: -PM, label: "−max" }, { v: 0, label: "0" }, { v: PM, label: "+max" }],
      xLabel: [["position ", 0], ["x", 1]], yLabel: [["momentum ", 0], ["p", 1]]
    });
    g.save(); P.clip(g);
    if (this.p.coarse) this.ent.drawCells(g, P);
    PSL.dots(g, P, this.x, this.q, this.ord, T.div, PSL.dotSize(W), this.p.coarse ? 0.3 : 1);
    // the two edges are the same place: arrows "out" on the right, "in" on the left
    g.fillStyle = T["ink-3"];
    var yA = P.Y(0.5 * PM), yB = P.Y(-0.5 * PM), xl = P.m.l, xr = P.m.l + P.iw;
    tri(g, xr - 2, yA, 1); tri(g, xl + 9, yA, 1);
    tri(g, xl + 2, yB, -1); tri(g, xr - 9, yB, -1);
    g.restore();
    if (this.sel >= 0) PSL.marker(g, P.X(this.x[this.sel]), P.Y(this.q[this.sel]));
  };
  function tri(g, x, y, dir) {               // small arrowhead pointing right (dir 1) or left (-1)
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * dir, y - 4.5); g.lineTo(x - 7 * dir, y + 4.5); g.closePath(); g.fill();
  }

  Ring.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, e = this.ent, tEnd = e.ts.length ? e.ts[e.ts.length - 1] : 0, lo = 0, hi = 0;
    for (var i = 0; i < e.ss.length; i++) { lo = Math.min(lo, e.ss[i]); hi = Math.max(hi, e.ss[i]); }
    var refs = this.custom ? [] : [{ y: Math.LN2, label: "ln 2" }];
    PSL.lineChart(g, W, H, {
      x0: 0, x1: PSL.niceMax(Math.max(4, tEnd)), y0: Math.min(0, lo * 1.1),
      y1: PSL.niceMax(Math.max(hi * 1.1, this.custom ? 0.2 : 0.9)),
      xLabel: [["time ", 0], ["t", 1]], yLabel: [["Δ", 0], ["S", 1], [" / ", 0], ["k", 1], ["B", 2]],
      series: [{ xs: e.ts, ys: e.ss, color: T.s1 }], refs: refs,
      hoverX: function (t) { return "t = " + t.toFixed(2); }
    }, hover);
  };

  Ring.prototype.readouts = function () {
    var k = 0;
    for (var i = 0; i < this.n; i++) if (this.x[i] < L / 2) k++;
    return [
      ["Copies in the left half, <i>x</i> &lt; <i>L</i>/2", (100 * k / this.n).toFixed(1) + " %"],
      ["Coarse-grained entropy change Δ<i>S</i>/<i>k</i><sub>B</sub>", this.ent.now.toFixed(3)]
    ];
  };

  Ring.prototype.clock = function () { return "t = " + this.t.toFixed(2); };

  PSL.test.ring = { L: L, wrap: PSL.wrap };

  PSL.register({
    id: "ring",
    group: "ensemble",
    title: "Ring",
    subtitle: "Free particles: out on the right, back in on the left",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="17" cy="17" r="11"/><circle cx="8" cy="11" r="2.3" fill="currentColor" stroke="none"/><circle cx="17" cy="6" r="2.3" fill="currentColor" stroke="none"/><circle cx="26" cy="11" r="2.3" fill="currentColor" stroke="none"/></svg>',
    blurb: "Copies of a free particle run round a loop. Leaving the plot on the right means coming back on the left, with the same momentum.",
    realTitle: "Real space",
    realNote: "one dot per copy · time unit = one lap at top speed",
    phaseTitle: "Phase space",
    phaseNote: "colour: <span class=\"key\"></span> starting momentum",
    drawHint: "Drag on the phase plot to draw your own starting set. Click a dot to follow that copy.",
    physics: "physics/ring.md",
    tryThis: [
      "Press play. The fast top edge races ahead; the part that leaves on the right comes back on the left.",
      "Wait for thin stripes, then press Reverse velocities: every stripe winds back.",
      "Turn on the coarse-grained view. Up close nothing is lost, but the blurred picture fills the ring."
    ],
    params: [
      { id: "preset", type: "choice", label: "Starting set", value: "A", reset: true, options: [
        { v: "A", label: "A: rectangle, p ≥ 0" },
        { v: "B", label: "B: rectangle, ±p" },
        { v: "M", label: "Gas in half the ring" }
      ] },
      { id: "coarse", type: "toggle", label: "Coarse-grained view", value: false }
    ],
    create: function () { return new Ring(); }
  });
})();
