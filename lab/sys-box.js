/* Box: free particles between hard walls (Kardar, problem 3.1).
   Exact motion by unfolding the walls: a copy moves on a straight line through
   mirror images of the box; odd images are mirrored, so there both the position
   and the momentum are reflected. Units m = Q = k_B T = 1 (walls at x = +-Q). */
(function () {
  "use strict";
  var PSL = window.PSL;
  var Q = 1, HY = 0.5, N = 5000, SEED = 20260929, RATE = 0.3;
  var GRID = [16, 16];
  // Small cloud: uniform ellipses in (x, p_x) and (y, p_y): centres and half-widths
  var CLOUD = { x: -0.45, a: 0.12, p: 1, b: 0.22, y: 0, ay: 0.12, py: 0.45, by: 0.15 };

  // Free flight for time t between walls at +-W, from z0 with momentum p (m = 1).
  // Returns the new position; out.s = sign change of the momentum, out.n = wall hits.
  function fold(z0, p, t, W, out) {
    var X = z0 + W + p * t;
    var n = Math.floor(X / (2 * W));
    var u = X - 2 * W * n;                   // 0 <= u < 2W
    out.n = Math.abs(n);
    if (n % 2 === 0) { out.s = 1; return u - W; }
    out.s = -1; return W - u;
  }
  var tmp = { n: 0, s: 1 };

  function inDisk(rnd) {
    var r = Math.sqrt(rnd()), th = 2 * Math.PI * rnd();
    return [r * Math.cos(th), r * Math.sin(th)];
  }

  function Box() {}

  Box.prototype.reset = function () {
    var rnd = PSL.rng(SEED), xs = [], ps = [], ys = [], qs = [], i, d;
    for (i = 0; i < N; i++) {
      if (this.p.preset === "cloud") {
        d = inDisk(rnd); xs.push(CLOUD.x + CLOUD.a * d[0]); ps.push(CLOUD.p + CLOUD.b * d[1]);
        d = inDisk(rnd); ys.push(CLOUD.y + CLOUD.ay * d[0]); qs.push(CLOUD.py + CLOUD.by * d[1]);
      } else {                               // Kardar 3.1: all at the centre, Maxwell momenta
        xs.push(0); ys.push(0);
        ps.push(PSL.gauss(rnd)); qs.push(PSL.gauss(rnd));
      }
    }
    var pmax = 0;
    for (i = 0; i < N; i++) pmax = Math.max(pmax, Math.abs(ps[i]));
    this.vhi = Math.max(0.5, 1.1 * pmax);
    this.load(xs, ps, ys, qs);
  };

  Box.prototype.load = function (xs, ps, ys, qs) {
    var n = xs.length, i, mean = 0, v = 0;
    this.n = n;
    this.x = new Float64Array(xs); this.px = new Float64Array(ps);
    this.y = new Float64Array(ys); this.py = new Float64Array(qs);
    // colour by starting p_x: ensemble mean +- 2 standard deviations
    for (i = 0; i < n; i++) mean += this.px[i];
    mean /= n;
    for (i = 0; i < n; i++) v += (this.px[i] - mean) * (this.px[i] - mean);
    var sd = Math.sqrt(v / n) || 1;
    this.bins = new Uint8Array(n);
    for (i = 0; i < n; i++) this.bins[i] = PSL.bin(this.px[i], mean - 2 * sd, mean + 2 * sd);
    this.ord = PSL.drawOrder(this.bins);
    this.box = { x0: -Q, x1: Q, y0: -this.vhi, y1: this.vhi };
    this.view = { x0: -1.04 * Q, x1: 1.04 * Q, y0: -1.04 * this.vhi, y1: 1.04 * this.vhi };
    this.ent = new PSL.EntropyTracker(this.box, GRID[0], GRID[1]);
    this.hits = new Uint32Array(n);
    this.t = 0;
    this.ent.update(0, this.x, this.px, n);
  };

  Box.prototype.advance = function (dt) {
    var h = dt * RATE, n = this.n;
    for (var i = 0; i < n; i++) {
      this.x[i] = fold(this.x[i], this.px[i], h, Q, tmp);
      this.px[i] *= tmp.s; this.hits[i] += tmp.n;
      this.y[i] = fold(this.y[i], this.py[i], h, HY, tmp);
      this.py[i] *= tmp.s;
    }
    this.t += h;
    this.ent.update(this.t, this.x, this.px, n);
  };

  Box.prototype.reverse = function () {
    for (var i = 0; i < this.n; i++) { this.px[i] = -this.px[i]; this.py[i] = -this.py[i]; }
    return "Velocities reversed at t = " + this.t.toFixed(2);
  };

  Box.prototype.drawSet = function (xa, xb, pa, pb) {
    xa = Math.max(-Q, xa); xb = Math.min(Q, xb); pa = Math.max(-this.vhi, pa); pb = Math.min(this.vhi, pb);
    if (xb - xa < 0.01 || pb - pa < 0.01) return;
    var rnd = PSL.rng(SEED + 99), xs = [], ps = [], ys = [], qs = [];
    for (var i = 0; i < N; i++) {
      xs.push(xa + (xb - xa) * rnd()); ps.push(pa + (pb - pa) * rnd());
      ys.push(HY * (2 * rnd() - 1)); qs.push(0.5 * (2 * rnd() - 1));
    }
    this.load(xs, ps, ys, qs);
  };

  Box.prototype.nearest = function (P, px, py) {
    var best = -1, bd = 144;
    for (var i = 0; i < this.n; i++) {
      var dx = P.X(this.x[i]) - px, dy = P.Y(this.px[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  // --------------------------------------------------------------- drawing
  Box.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, pad = 18, s = Math.min((W - 2 * pad) / (2 * Q), (H - 70) / (2 * HY));
    var cx = W / 2, cy = (H - 26) / 2, bw = 2 * Q * s, bh = 2 * HY * s, i, k;
    var X0 = cx - Q * s, Y0 = cy - HY * s;
    g.save();
    g.fillStyle = PSL.alpha(T.grid, 0.6); g.fillRect(X0, Y0, bw, bh);
    var o = this.ord.order, sg = this.ord.segs, size = PSL.dotSize(W);
    for (var j = 0; j < sg.length; j += 3) {
      g.fillStyle = T.div[sg[j + 2]];
      for (k = sg[j]; k < sg[j + 1]; k++) {
        i = o[k];
        g.fillRect(cx + this.x[i] * s - size / 2, cy - this.y[i] * s - size / 2, size, size);
      }
    }
    g.strokeStyle = T.ink; g.lineWidth = 2.5;
    g.strokeRect(X0, Y0, bw, bh);
    // ruler under the box: the same x as in the phase plot
    var ry = Y0 + bh + 14;
    g.strokeStyle = T["ink-3"]; g.lineWidth = 1;
    g.beginPath(); g.moveTo(X0, ry); g.lineTo(X0 + bw, ry);
    [-Q, 0, Q].forEach(function (v) { g.moveTo(cx + v * s, ry - 4); g.lineTo(cx + v * s, ry + 4); });
    g.stroke();
    g.fillStyle = T["ink-3"]; g.textBaseline = "top";
    PSL.rich(g, [["−", 0], ["Q", 1]], X0, ry + 7, "center", 11);
    PSL.rich(g, [["0", 0]], cx, ry + 7, "center", 11);
    PSL.rich(g, [["Q", 1]], X0 + bw, ry + 7, "center", 11);
    PSL.rich(g, [["x", 1]], cx + bw / 4, ry + 7, "center", 11);
    if (this.sel >= 0) PSL.marker(g, cx + this.x[this.sel] * s, cy - this.y[this.sel] * s);
    g.restore();
  };

  Box.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, P = new PSL.Plot(W, H, this.view, PSL.phaseMargins(W));
    this.plot = P;
    PSL.axes(g, P, {
      xTicks: [{ v: -Q, label: "−Q" }, { v: -Q / 2, label: "−Q/2" }, { v: 0, label: "0" }, { v: Q / 2, label: "Q/2" }, { v: Q, label: "Q" }],
      xLabel: [["position ", 0], ["x", 1]], yLabel: [["momentum ", 0], ["p", 1], ["x", 2]]
    });
    g.save(); P.clip(g);
    if (this.p.coarse) this.ent.drawCells(g, P);
    PSL.dots(g, P, this.x, this.px, this.ord, T.div, PSL.dotSize(W), this.p.coarse ? 0.3 : 1);
    // the walls
    g.strokeStyle = T.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(P.X(-Q), P.m.t); g.lineTo(P.X(-Q), P.m.t + P.ih);
    g.moveTo(P.X(Q), P.m.t); g.lineTo(P.X(Q), P.m.t + P.ih); g.stroke();
    g.restore();
    if (this.sel >= 0) PSL.marker(g, P.X(this.x[this.sel]), P.Y(this.px[this.sel]));
  };

  Box.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, e = this.ent, tEnd = e.ts.length ? e.ts[e.ts.length - 1] : 0, lo = 0, hi = 0;
    for (var i = 0; i < e.ss.length; i++) { lo = Math.min(lo, e.ss[i]); hi = Math.max(hi, e.ss[i]); }
    PSL.lineChart(g, W, H, {
      x0: 0, x1: PSL.niceMax(Math.max(4, tEnd)), y0: Math.min(0, lo * 1.1), y1: PSL.niceMax(Math.max(0.5, hi * 1.1)),
      xLabel: [["time ", 0], ["t", 1]], yLabel: [["Δ", 0], ["S", 1], [" / ", 0], ["k", 1], ["B", 2]],
      series: [{ xs: e.ts, ys: e.ss, color: T.s1 }]
    }, hover);
  };

  Box.prototype.readouts = function () {
    var x2 = 0, i;
    for (i = 0; i < this.n; i++) x2 += this.x[i] * this.x[i];
    var r = [
      ["Spread in position ⟨<i>x</i>²⟩/<i>Q</i>²", (x2 / this.n).toFixed(3)],
      ["Coarse-grained entropy change Δ<i>S</i>/<i>k</i><sub>B</sub>", this.ent.now.toFixed(3)]
    ];
    if (this.sel >= 0) r.push(["Wall hits of the followed copy", String(this.hits[this.sel])]);
    return r;
  };

  Box.prototype.clock = function () { return "t = " + this.t.toFixed(2); };

  PSL.test.box = { fold: fold, Q: Q };

  PSL.register({
    id: "box",
    group: "ensemble",
    title: "Box with walls",
    subtitle: "Free particles bouncing between two walls",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="9" width="26" height="16" rx="1.5"/><circle cx="11" cy="15" r="2" fill="currentColor" stroke="none"/><circle cx="20" cy="19" r="2" fill="currentColor" stroke="none"/><path d="M13 15h5M17.5 13.5 19 15l-1.5 1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    blurb: "Copies of one particle bounce elastically between two walls. A bounce flips the sign of the momentum, so what leaves on the right returns from below.",
    realTitle: "Real space",
    realNote: "one dot per copy",
    phaseTitle: "Phase space",
    phaseNote: "colour: <span class=\"key\"></span> starting momentum",
    drawHint: "Drag on the phase plot to draw your own starting set. Click a dot to follow that copy.",
    physics: "physics/box.md",
    tryThis: [
      "Watch the small cloud stretch, hit the right wall and re-enter the plot from below.",
      "Choose “All at the centre”: every copy starts at one point with a different speed (Kardar, problem 3.1).",
      "Let it run, then reverse the velocities: the stripes fold back into the starting set."
    ],
    params: [
      { id: "preset", type: "choice", label: "Starting set", value: "cloud", reset: true, options: [
        { v: "cloud", label: "Small cloud" },
        { v: "kardar", label: "All at the centre (Kardar 3.1)" }
      ] },
      { id: "coarse", type: "toggle", label: "Coarse-grained view", value: false }
    ],
    create: function () { return new Box(); }
  });
})();
