/* Hard-disk gas in a unit box, event-driven: the program finds the exact time of
   the next collision (disk-disk or disk-wall), moves every disk in a straight line
   to that time, applies the elastic collision rule, and repeats. No time step.
   Units: box side 1, disk mass 1, starting speed 1 (for "same speed").
   Boltzmann's H is estimated from the speed histogram, assuming the velocity
   distribution is isotropic:  f(v) = P_b / (2 pi v_b dv)  and
   H = sum_b P_b ln f_b  ~  integral of f ln f d^2v. */
(function () {
  "use strict";
  var PSL = window.PSL;
  var PHI = 0.12, SEED = 20261203, RATE = 0.05, NB = 32;

  function Gas(n, preset, seed) {
    var rnd = PSL.rng(seed), r = Math.sqrt(PHI / (n * Math.PI)), i, j, tries = 0;
    this.n = n; this.r = r;
    this.x = new Float64Array(n); this.y = new Float64Array(n);
    this.vx = new Float64Array(n); this.vy = new Float64Array(n);
    var xmax = preset === "left" ? 0.5 - r : 1 - r;
    for (i = 0; i < n; i++) {
      var ok = false;
      while (!ok) {
        if (++tries > 200000) throw new Error("could not place the disks without overlap");
        var px = r + (xmax - r) * rnd(), py = r + (1 - 2 * r) * rnd();
        ok = true;
        for (j = 0; j < i; j++) {
          var dx = this.x[j] - px, dy = this.y[j] - py;
          if (dx * dx + dy * dy < 4.0004 * r * r) { ok = false; break; }
        }
        if (ok) { this.x[i] = px; this.y[i] = py; }
      }
      // speeds: all 1, or cold left (0.6) and hot right (1.28), with <v^2> = 1 in both cases
      var s = 1;
      if (preset === "hotcold") s = this.x[i] < 0.5 ? 0.6 : Math.sqrt(2 - 0.36);
      var a = 2 * Math.PI * rnd();
      this.vx[i] = s * Math.cos(a); this.vy[i] = s * Math.sin(a);
    }
    this.t = 0; this.pairs = 0; this.wallHits = 0;
    this.tn = new Float64Array(n); this.pt = new Int32Array(n); this.last = new Int32Array(n);
    this.repredictAll();
  }

  Gas.prototype.repredictAll = function () {
    this.last.fill(-9);
    for (var i = 0; i < this.n; i++) this.predict(i);
  };

  // Earliest next event of disk i. Partner codes: j >= 0 disk, -2 side wall, -3 top/bottom wall.
  Gas.prototype.predict = function (i) {
    var x = this.x[i], y = this.y[i], vx = this.vx[i], vy = this.vy[i], r = this.r, best = Infinity, who = -1, t;
    if (vx > 0) t = (1 - r - x) / vx; else if (vx < 0) t = (r - x) / vx; else t = Infinity;
    if (t < best) { best = Math.max(0, t); who = -2; }
    if (vy > 0) t = (1 - r - y) / vy; else if (vy < 0) t = (r - y) / vy; else t = Infinity;
    if (t < best) { best = Math.max(0, t); who = -3; }
    var s2 = 4 * r * r, X = this.x, Y = this.y, VX = this.vx, VY = this.vy, li = this.last[i];
    for (var j = 0; j < this.n; j++) {
      if (j === i) continue;
      var dx = X[j] - x, dy = Y[j] - y, dvx = VX[j] - vx, dvy = VY[j] - vy;
      var b = dx * dvx + dy * dvy;
      if (b >= 0) continue;                  // moving apart
      var v2 = dvx * dvx + dvy * dvy, d2 = dx * dx + dy * dy, disc = b * b - v2 * (d2 - s2);
      if (disc < 0) continue;                // they miss each other
      var tc = (d2 - s2) / (-b + Math.sqrt(disc));
      if (tc < 0) tc = 0;                    // touching (round-off) and approaching: now
      if (j === li && tc < 1e-10) continue;  // the pair that has just collided
      if (tc < best) { best = tc; who = j; }
    }
    this.tn[i] = this.t + best; this.pt[i] = who;
  };

  Gas.prototype.drift = function (dt) {
    for (var i = 0; i < this.n; i++) { this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; }
  };

  Gas.prototype.collide = function (i, j) {
    var redo = [i], k;
    if (j === -2) { this.vx[i] = -this.vx[i]; this.wallHits++; this.last[i] = -2; }
    else if (j === -3) { this.vy[i] = -this.vy[i]; this.wallHits++; this.last[i] = -3; }
    else {
      var dx = this.x[j] - this.x[i], dy = this.y[j] - this.y[i], d = Math.sqrt(dx * dx + dy * dy);
      var nx = dx / d, ny = dy / d;
      var dvn = (this.vx[j] - this.vx[i]) * nx + (this.vy[j] - this.vy[i]) * ny;
      this.vx[i] += dvn * nx; this.vy[i] += dvn * ny;
      this.vx[j] -= dvn * nx; this.vy[j] -= dvn * ny;
      this.pairs++; this.last[i] = j; this.last[j] = i;
      redo.push(j);
    }
    // disks whose predicted partner took part are re-predicted as well
    var n0 = redo.length;
    for (k = 0; k < this.n; k++) {
      var p = this.pt[k];
      if (p >= 0 && (p === redo[0] || (n0 > 1 && p === redo[1])) && k !== redo[0] && (n0 < 2 || k !== redo[1])) redo.push(k);
    }
    for (k = 0; k < redo.length; k++) this.predict(redo[k]);
  };

  // Advance by model time dt, handling every event on the way.
  Gas.prototype.run = function (dt) {
    var tEnd = this.t + dt, guard = 0;
    for (;;) {
      var k = 0, tmin = this.tn[0];
      for (var i = 1; i < this.n; i++) if (this.tn[i] < tmin) { tmin = this.tn[i]; k = i; }
      if (tmin > tEnd) { this.drift(tEnd - this.t); this.t = tEnd; return; }
      this.drift(tmin - this.t); this.t = tmin;
      this.collide(k, this.pt[k]);
      if (++guard > 2000000) throw new Error("hard disks: too many events in one step");
    }
  };

  Gas.prototype.reverse = function () {
    for (var i = 0; i < this.n; i++) { this.vx[i] = -this.vx[i]; this.vy[i] = -this.vy[i]; }
    this.repredictAll();
  };

  Gas.prototype.energy = function () {
    var e = 0;
    for (var i = 0; i < this.n; i++) e += 0.5 * (this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]);
    return e;
  };

  // Speed histogram (counts per bin, for display up to vmax) and the H estimate.
  // Rare speeds above vmax go into further bins of the same width: they count in H
  // but are not drawn.
  Gas.prototype.histogram = function (vmax, counts) {
    counts.fill(0);
    var dv = vmax / NB, extra = {}, i, b, H = 0;
    for (i = 0; i < this.n; i++) {
      var s = Math.sqrt(this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i]);
      b = Math.floor(s / dv);
      if (b < NB) counts[b]++; else extra[b] = (extra[b] || 0) + 1;
    }
    var n = this.n;
    function add(c, bin) {
      var P = c / n, vb = (bin + 0.5) * dv;
      H += P * Math.log(P / (2 * Math.PI * vb * dv));
    }
    for (i = 0; i < NB; i++) if (counts[i]) add(counts[i], i);
    for (b in extra) add(extra[b], Number(b));
    return H;
  };

  // ------------------------------------------------------------------ the lab system
  function Disks() {}

  Disks.prototype.reset = function () {
    this.gas = new Gas(this.p.n, this.p.preset, SEED);
    var e = this.gas.energy() / this.gas.n;  // = <v^2>/2
    this.v2 = 2 * e;
    this.sig2 = this.v2 / 2;                 // 2D Maxwell: <v^2> = 2 k_B T / m
    this.vmax = Math.max(3.6 * Math.sqrt(this.v2), 1.5);
    this.Heq = -Math.log(2 * Math.PI * this.sig2) - 1;
    this.counts = new Uint32Array(NB);
    this.H = this.gas.histogram(this.vmax, this.counts);
    this.ts = [0]; this.hs = [this.H]; this.next = 0.01; this.marks = [];
  };

  Disks.prototype.advance = function (dt) {
    this.gas.run(dt * RATE);
    this.H = this.gas.histogram(this.vmax, this.counts);
    if (this.gas.t >= this.next) {
      this.ts.push(this.gas.t); this.hs.push(this.H); this.next = this.gas.t + 0.01;
      if (this.ts.length > 4000) { this.ts.splice(0, 1); this.hs.splice(0, 1); }
    }
  };

  Disks.prototype.reverse = function () {
    this.gas.reverse();
    this.marks.push(this.gas.t);
    return "Velocities reversed at t = " + this.gas.t.toFixed(2);
  };

  Disks.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, G = this.gas, side = Math.min(W - 24, H - 24), x0 = (W - side) / 2, y0 = (H - side) / 2, i;
    g.save();
    g.fillStyle = PSL.alpha(T.grid, 0.6); g.fillRect(x0, y0, side, side);
    var rr = Math.max(1.2, G.r * side);
    for (i = 0; i < G.n; i++) {
      var s = Math.sqrt(G.vx[i] * G.vx[i] + G.vy[i] * G.vy[i]);
      g.fillStyle = T.div[PSL.bin(s, 0.3, 1.7)];
      g.beginPath(); g.arc(x0 + G.x[i] * side, y0 + (1 - G.y[i]) * side, rr, 0, 2 * Math.PI); g.fill();
    }
    g.strokeStyle = T.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, side, side);
    g.restore();
  };

  Disks.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, dv = this.vmax / NB, peak = Math.exp(-0.5) / Math.sqrt(this.sig2), ymax = 1.45 * peak, i;
    var P = new PSL.Plot(W, H, { x0: 0, x1: this.vmax, y0: 0, y1: ymax }, PSL.phaseMargins(W));
    this.plot = null;                        // no drawing of starting sets here
    PSL.axes(g, P, { xLabel: [["speed ", 0], ["v", 1]], yLabel: [["fraction of disks per unit speed", 0]], yTarget: 4 });
    g.save(); P.clip(g);
    g.fillStyle = PSL.alpha(T.s1, 0.55);
    for (i = 0; i < NB; i++) {
      var hgt = this.counts[i] / (this.gas.n * dv);
      if (!hgt) continue;
      var xa = P.X(i * dv) + 1, xb = P.X((i + 1) * dv) - 1;
      g.fillRect(xa, P.Y(hgt), Math.max(1, xb - xa), P.Y(0) - P.Y(hgt));
    }
    g.strokeStyle = T.ink; g.lineWidth = 2;
    g.beginPath();
    for (i = 0; i <= 200; i++) {
      var v = this.vmax * i / 200, f = v / this.sig2 * Math.exp(-v * v / (2 * this.sig2));
      if (i) g.lineTo(P.X(v), P.Y(f)); else g.moveTo(P.X(v), P.Y(f));
    }
    g.stroke();
    g.restore();
    // direct label for the curve
    g.fillStyle = T["ink-2"]; g.font = "12px " + T.font; g.textAlign = "left"; g.textBaseline = "bottom";
    var vl = 1.75 * Math.sqrt(this.sig2), fl = vl / this.sig2 * Math.exp(-vl * vl / (2 * this.sig2));
    g.fillText("Maxwell–Boltzmann", P.X(vl) + 6, P.Y(fl) - 4);
  };

  Disks.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, tEnd = this.ts[this.ts.length - 1], lo = this.Heq, hi = this.Heq;
    for (var i = 0; i < this.hs.length; i++) { lo = Math.min(lo, this.hs[i]); hi = Math.max(hi, this.hs[i]); }
    var P = PSL.lineChart(g, W, H, {
      x0: 0, x1: PSL.niceMax(Math.max(1, tEnd)), y0: Math.floor(lo * 2 - 0.5) / 2, y1: Math.ceil(hi * 2 + 0.25) / 2,
      xLabel: [["time ", 0], ["t", 1]], yLabel: [["Boltzmann's ", 0], ["H", 1]],
      series: [{ xs: this.ts, ys: this.hs, color: T.s1 }],
      refs: [{ y: this.Heq, label: "Maxwell–Boltzmann value" }]
    }, hover);
    // reversal moments
    g.save(); g.strokeStyle = T.s2; g.lineWidth = 1.5; g.setLineDash([3, 3]);
    this.marks.forEach(function (m) {
      if (m < P.b.x0 || m > P.b.x1) return;
      g.beginPath(); g.moveTo(P.X(m), P.m.t); g.lineTo(P.X(m), P.m.t + P.ih); g.stroke();
    });
    g.restore();
  };

  Disks.prototype.readouts = function () {
    return [
      ["Collisions per disk", (2 * this.gas.pairs / this.gas.n).toFixed(1)],
      ["Boltzmann's <i>H</i>", this.H.toFixed(3)],
      ["<i>H</i> for Maxwell–Boltzmann", this.Heq.toFixed(3)]
    ];
  };

  Disks.prototype.clock = function () { return "t = " + this.gas.t.toFixed(2); };

  PSL.test.disks = { Gas: Gas, NB: NB };

  PSL.register({
    id: "disks",
    group: "many",
    title: "Hard-disk gas",
    subtitle: "Collisions bring any start to Maxwell–Boltzmann",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="4" width="26" height="26" rx="2"/><circle cx="11" cy="12" r="2.6"/><circle cx="21" cy="10" r="2.6"/><circle cx="16" cy="20" r="2.6"/><circle cx="24" cy="23" r="2.6"/><circle cx="10" cy="24" r="2.6"/></svg>',
    blurb: "Hundreds of disks collide elastically. From any starting speeds the distribution settles on the Maxwell–Boltzmann curve, and Boltzmann's H goes down.",
    realTitle: "Real space",
    realNote: "colour: <span class=\"key\"></span> speed, slow to fast",
    phaseTitle: "Speed distribution",
    phaseNote: "bars: the disks now · line: equilibrium",
    physics: "physics/hard-disks.md",
    tryThis: [
      "Press play: the single spike of equal speeds spreads into the Maxwell–Boltzmann curve within a few collisions per disk.",
      "After two or three collisions per disk, reverse the velocities: the gas runs back and H climbs again.",
      "Reverse after twenty collisions per disk instead: rounding errors have grown too large, the gas does not come back, and H stays low."
    ],
    params: [
      { id: "preset", type: "choice", label: "Starting state", value: "same", reset: true, options: [
        { v: "same", label: "Same speed" },
        { v: "hotcold", label: "Hot and cold halves" },
        { v: "left", label: "All in the left half" }
      ] },
      { id: "n", type: "range", label: "Number of disks", min: 100, max: 800, step: 50, value: 400, reset: true, format: function (v) { return String(v); },
        hint: "The disks always cover 12% of the box." }
    ],
    create: function () { return new Disks(); }
  });
})();
