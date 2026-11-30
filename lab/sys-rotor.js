/* Kicked rotor (Chirikov standard map), seen once per kick:
     p' = p + K sin(theta),   theta' = theta + p'      (both taken mod 2 pi)
   theta = 0 is "up"; each kick is a brief pull towards theta = pi ("down").
   With K = 0 this is the free rotor: the Ring, seen once per time unit. */
(function () {
  "use strict";
  var PSL = window.PSL;
  var TAU = 2 * Math.PI, N = 4000, SEED = 20261202, RATE = 3;   // RATE: kicks per second at 1x
  var GRID = [24, 24];
  var PRESETS = {
    chaos: { th: 0.25, p: 0.15, r: 0.1, shape: "disk" },
    island: { th: Math.PI, p: 0, r: 0.35, shape: "disk" },
    rect: { th0: 0, th1: Math.PI, p0: 0, p1: Math.PI, shape: "rect" }
  };

  function pw(p) { return PSL.wrap(p + Math.PI, TAU) - Math.PI; }   // momentum into [-pi, pi)
  function forward(th, p, n, K) {
    for (var i = 0; i < n; i++) {
      p[i] = pw(p[i] + K * Math.sin(th[i]));
      th[i] = PSL.wrap(th[i] + p[i], TAU);
    }
  }
  function backward(th, p, n, K) {           // exact inverse of forward()
    for (var i = 0; i < n; i++) {
      th[i] = PSL.wrap(th[i] - p[i], TAU);
      p[i] = pw(p[i] - K * Math.sin(th[i]));
    }
  }

  function Rotor() {}

  Rotor.prototype.reset = function () {
    var c = PRESETS[this.p.preset], rnd = PSL.rng(SEED), ths = [], ps = [];
    for (var i = 0; i < N; i++) {
      if (c.shape === "disk") {
        var r = c.r * Math.sqrt(rnd()), a = TAU * rnd();
        ths.push(PSL.wrap(c.th + r * Math.cos(a), TAU)); ps.push(pw(c.p + r * Math.sin(a)));
      } else {
        ths.push(c.th0 + (c.th1 - c.th0) * rnd()); ps.push(c.p0 + (c.p1 - c.p0) * rnd());
      }
    }
    this.load(ths, ps);
  };

  Rotor.prototype.load = function (ths, ps) {
    var n = ths.length, i;
    this.n = n;
    this.th = new Float64Array(ths); this.q = new Float64Array(ps);
    this.th0 = new Float64Array(ths); this.q0 = new Float64Array(ps);
    // colour by starting angle, so the stretching and folding stay visible
    var lo = Infinity, hi = -Infinity;
    for (i = 0; i < n; i++) { lo = Math.min(lo, this.th[i]); hi = Math.max(hi, this.th[i]); }
    if (hi - lo < 1e-9) hi = lo + 1e-9;
    this.bins = new Uint8Array(n);
    for (i = 0; i < n; i++) this.bins[i] = PSL.bin(this.th[i], lo, hi);
    this.ord = PSL.drawOrder(this.bins);
    this.box = { x0: 0, x1: TAU, y0: -Math.PI, y1: Math.PI };
    this.view = this.box;
    this.ent = new PSL.EntropyTracker(this.box, GRID[0], GRID[1]);
    this.kick = 0; this.steps = 0; this.acc = 0; this.dir = 1; this.flash = 0;
    this.ent.update(0, this.th, this.q, n);
  };

  Rotor.prototype.step = function () {
    if (this.dir > 0) { forward(this.th, this.q, this.n, this.p.K); this.kick++; }
    else { backward(this.th, this.q, this.n, this.p.K); this.kick--; }
    this.steps++;
    this.flash = 1;
    this.ent.update(this.steps, this.th, this.q, this.n);
  };

  Rotor.prototype.advance = function (dt) {
    this.acc += dt * RATE;
    this.flash = Math.max(0, this.flash - dt * 4);
    var guard = 0;
    while (this.acc >= 1 && guard++ < 60) { this.step(); this.acc -= 1; }
    if (this.acc >= 1) this.acc = 0;         // very high speed: drop the backlog, never the order
  };

  Rotor.prototype.reverse = function () {
    this.dir = -this.dir;
    return this.dir < 0 ? "Running backwards from kick " + this.kick : "Running forwards from kick " + this.kick;
  };

  Rotor.prototype.onParam = function () { this.bg = null; };

  Rotor.prototype.drawSet = function (xa, xb, pa, pb) {
    xa = Math.max(0, xa); xb = Math.min(TAU, xb); pa = Math.max(-Math.PI, pa); pb = Math.min(Math.PI, pb);
    if (xb - xa < 0.01 || pb - pa < 0.01) return;
    var rnd = PSL.rng(SEED + 99), ths = [], ps = [];
    for (var i = 0; i < N; i++) { ths.push(xa + (xb - xa) * rnd()); ps.push(pa + (pb - pa) * rnd()); }
    this.load(ths, ps);
  };

  Rotor.prototype.nearest = function (P, px, py) {
    var best = -1, bd = 144;
    for (var i = 0; i < this.n; i++) {
      var dx = P.X(this.th[i]) - px, dy = P.Y(this.q[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  function fmtSmall(v) { return v >= 0.01 ? v.toFixed(2) : v === 0 ? "0" : v.toExponential(0); }

  // How far the copies are from where they started (mean distance on the torus).
  Rotor.prototype.returnError = function () {
    var s = 0;
    for (var i = 0; i < this.n; i++) {
      var a = Math.abs(this.th[i] - this.th0[i]); a = Math.min(a, TAU - a);
      var b = Math.abs(this.q[i] - this.q0[i]); b = Math.min(b, TAU - b);
      s += Math.sqrt(a * a + b * b);
    }
    return s / this.n;
  };

  // --------------------------------------------------------------- drawing
  Rotor.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, cx = W / 2, cy = H / 2 + 4, R = Math.min(W, H) * 0.36, i, k;
    g.save();
    g.strokeStyle = this.flash > 0 ? PSL.alpha(T.accent, 0.25 + 0.6 * this.flash) : T.grid;
    g.lineWidth = 3 + 5 * this.flash;
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    var o = this.ord.order, s = this.ord.segs;
    for (var j = 0; j < s.length; j += 3) {
      g.fillStyle = T.div[s[j + 2]];
      for (k = s[j]; k < s[j + 1]; k++) {
        i = o[k];
        var r = R - 14 + 28 * ((i * 0.6180339887) % 1);
        g.fillRect(cx + r * Math.sin(this.th[i]) - 1, cy - r * Math.cos(this.th[i]) - 1, 2, 2);
      }
    }
    if (this.sel >= 0) {
      var a = this.th[this.sel];
      g.strokeStyle = T.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.sin(a), cy - R * Math.cos(a)); g.stroke();
      PSL.marker(g, cx + R * Math.sin(a), cy - R * Math.cos(a));
    }
    g.fillStyle = T.ink; g.beginPath(); g.arc(cx, cy, 3.5, 0, TAU); g.fill();
    g.fillStyle = T["ink-3"]; g.textBaseline = "alphabetic";
    PSL.rich(g, [["θ", 1], [" = 0", 0]], cx, cy - R - 20, "center", 12);
    PSL.rich(g, [["θ", 1], [" = π", 0]], cx, cy + R + 28, "center", 12);
    g.restore();
  };

  // Faint orbits of a grid of starting points: islands and the chaotic sea for this K.
  Rotor.prototype.background = function (P) {
    var T = PSL.theme, key = [this.p.K, P.W, P.H, T.surface].join("|");
    if (this.bg && this.bgKey === key) return this.bg;
    var c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(P.W * dpr); c.height = Math.round(P.H * dpr);
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PSL.alpha(T["ink-3"], 0.4);
    var M = 9, steps = 300, K = this.p.K, th = new Float64Array(1), p = new Float64Array(1);
    for (var a = 0; a < M; a++) {
      for (var b = 0; b < M; b++) {
        th[0] = TAU * (a + 0.5) / M; p[0] = -Math.PI + TAU * (b + 0.5) / M;
        for (var s = 0; s < steps; s++) {
          forward(th, p, 1, K);
          g.fillRect(P.X(th[0]) - 0.5, P.Y(p[0]) - 0.5, 1, 1);
        }
      }
    }
    this.bg = c; this.bgKey = key;
    return c;
  };

  Rotor.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, P = new PSL.Plot(W, H, this.view, PSL.phaseMargins(W));
    this.plot = P;
    PSL.axes(g, P, {
      xTicks: [{ v: 0, label: "0" }, { v: Math.PI / 2, label: "π/2" }, { v: Math.PI, label: "π" }, { v: 1.5 * Math.PI, label: "3π/2" }, { v: TAU, label: "2π" }],
      yTicks: [{ v: -Math.PI, label: "−π" }, { v: 0, label: "0" }, { v: Math.PI, label: "π" }],
      xLabel: [["angle ", 0], ["θ", 1]], yLabel: [["angular momentum ", 0], ["p", 1]], grid: false
    });
    g.save(); P.clip(g);
    g.drawImage(this.background(P), 0, 0, W, H);
    if (this.p.coarse) this.ent.drawCells(g, P);
    PSL.dots(g, P, this.th, this.q, this.ord, T.div, PSL.dotSize(W), this.p.coarse ? 0.3 : 1);
    g.restore();
    if (this.sel >= 0) PSL.marker(g, P.X(this.th[this.sel]), P.Y(this.q[this.sel]));
  };

  Rotor.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, e = this.ent, nEnd = e.ts.length ? e.ts[e.ts.length - 1] : 0, lo = 0, hi = 0;
    for (var i = 0; i < e.ss.length; i++) { lo = Math.min(lo, e.ss[i]); hi = Math.max(hi, e.ss[i]); }
    PSL.lineChart(g, W, H, {
      x0: 0, x1: PSL.niceMax(Math.max(20, nEnd)), y0: Math.min(0, lo * 1.1), y1: PSL.niceMax(Math.max(0.5, hi * 1.1)),
      xLabel: [["steps taken (kicks forwards and back)", 0]], yLabel: [["Δ", 0], ["S", 1], [" / ", 0], ["k", 1], ["B", 2]],
      series: [{ xs: e.ts, ys: e.ss, color: T.s1 }],
      hoverX: function (t) { return "step " + Math.round(t); }
    }, hover);
  };

  Rotor.prototype.readouts = function () {
    return [
      ["Coarse-grained entropy change Δ<i>S</i>/<i>k</i><sub>B</sub>", this.ent.now.toFixed(3)],
      ["Mean distance from the starting point", fmtSmall(this.returnError())]
    ];
  };

  Rotor.prototype.clock = function () { return "kick " + this.kick + (this.dir < 0 ? " ←" : ""); };

  PSL.test.rotor = { forward: forward, backward: backward };

  PSL.register({
    id: "rotor",
    group: "ensemble",
    title: "Kicked rotor",
    subtitle: "A wheel kicked at regular intervals: islands and chaos",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="15" cy="18" r="10"/><path d="M15 18 21.5 10.5" stroke-linecap="round"/><path d="M27 4l-3 6h4l-3 6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    blurb: "A freely spinning wheel gets a short kick at regular intervals. Gentle kicks leave orderly islands; strong kicks give chaos, which stirs the cloud for real.",
    realTitle: "Real space",
    realNote: "angle of every copy · kicks pull towards <i>θ</i> = π",
    phaseTitle: "Phase space, once per kick",
    phaseNote: "colour: <span class=\"key\"></span> starting angle · grey: sample orbits",
    drawHint: "Drag on the phase plot to draw your own starting set. Click a dot to follow that copy. Momentum is shown modulo 2π.",
    physics: "physics/kicked-rotor.md",
    reverseLabel: "Run backwards",
    tryThis: [
      "Set the kick strength to 0: this is the Ring again, seen once per kick.",
      "Raise the kick strength slowly: the grey orbits break up into islands and a chaotic sea.",
      "In the chaotic sea, run about 100 kicks forwards, then backwards: errors of 1 part in 10¹⁶ grow until the cloud cannot get home. In an island it always returns."
    ],
    params: [
      { id: "K", type: "range", label: "Kick strength <i>K</i>", min: 0, max: 5, step: 0.05, value: 1.5, format: function (v) { return v.toFixed(2); } },
      { id: "preset", type: "choice", label: "Starting set", value: "chaos", reset: true, options: [
        { v: "chaos", label: "Cloud in the chaotic sea" },
        { v: "island", label: "Cloud in an island" },
        { v: "rect", label: "Rectangle" }
      ] },
      { id: "coarse", type: "toggle", label: "Coarse-grained view", value: false }
    ],
    create: function () { return new Rotor(); }
  });
})();
