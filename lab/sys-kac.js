/* Kac ring: N balls on N sites of a ring, each blue or orange. Every step each ball
   moves one site clockwise; a fixed set of M marked edges flips the colour of any
   ball that crosses them. The dynamics is exactly reversible and returns to its
   start after 2N steps (after N if M is even). The Boltzmann-like prediction for
   the colour difference is  Delta(t) = (1 - 2 mu)^t Delta(0),  mu = M / N.
   Optional: re-draw the markers at random after every step (then the prediction
   is exact on average and the dynamics no longer returns). */
(function () {
  "use strict";
  var PSL = window.PSL;
  var SEED = 20261204, RATE = 10;            // steps per second at 1x

  function Kac() {}

  Kac.prototype.placeMarkers = function () {
    var n = this.n, m = this.M, idx = [], i;
    for (i = 0; i < n; i++) idx.push(i);
    for (i = 0; i < m; i++) {                // partial Fisher-Yates: M distinct edges
      var j = i + Math.floor(this.rnd() * (n - i)), t = idx[i];
      idx[i] = idx[j]; idx[j] = t;
    }
    this.mark.fill(0);
    for (i = 0; i < m; i++) this.mark[idx[i]] = 1;
  };

  Kac.prototype.reset = function () {
    this.n = this.p.n;
    this.M = Math.max(1, Math.round(this.p.mu * this.n));
    this.rnd = PSL.rng(SEED);
    this.mark = new Uint8Array(this.n);      // mark[k]: edge between site k and k+1
    this.placeMarkers();
    this.c = new Uint8Array(this.n);         // colour of the ball on site k (0 blue, 1 orange)
    this.k = 0; this.f = 0; this.dir = 1; this.steps = 0;
    this.ts = [0]; this.ds = [1];
  };

  Kac.prototype.delta = function () {
    var s = 0;
    for (var i = 0; i < this.n; i++) s += this.c[i];
    return (this.n - 2 * s) / this.n;        // (blue - orange) / N
  };

  // One whole step in the current direction (exact, integer arithmetic).
  Kac.prototype.commit = function (dir) {
    var n = this.n, c = this.c, m = this.mark, out = new Uint8Array(n), i;
    if (dir > 0) for (i = 0; i < n; i++) out[(i + 1) % n] = c[i] ^ m[i];
    else for (i = 0; i < n; i++) out[i] = c[(i + 1) % n] ^ m[i];
    this.c = out;
    this.k += dir;
    this.steps++;
    if (this.p.shuffle) this.placeMarkers();
    this.ts.push(this.steps); this.ds.push(this.delta());
    if (this.ts.length > 6000) { this.ts.splice(0, 1); this.ds.splice(0, 1); }
  };

  Kac.prototype.advance = function (dt) {
    this.f += dt * RATE;
    var guard = 0;
    while (this.f >= 1 && guard++ < 200) { this.commit(this.dir); this.f -= 1; }
    if (this.f >= 1) this.f = 0;
  };

  Kac.prototype.reverse = function () {
    // finish the half-made step, then move back along the same path
    if (this.f > 0) { this.commit(this.dir); this.f = 1 - this.f; }
    this.dir = -this.dir;
    return "Velocities reversed at step " + this.k;
  };

  Kac.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, n = this.n, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.38, i;
    var sp = 2 * Math.PI * R / n, size = Math.max(1.6, Math.min(6, sp * 0.75));
    var shift = this.dir > 0 ? this.f : -this.f;
    g.save();
    g.strokeStyle = T.grid; g.lineWidth = size + 6;
    g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
    // markers on the edges between sites (half-way between neighbouring sites)
    g.strokeStyle = T.ink; g.lineWidth = 2;
    g.beginPath();
    for (i = 0; i < n; i++) {
      if (!this.mark[i]) continue;
      var a = 2 * Math.PI * (i + 0.5) / n;
      g.moveTo(cx + (R + size / 2 + 3) * Math.sin(a), cy - (R + size / 2 + 3) * Math.cos(a));
      g.lineTo(cx + (R + size / 2 + 11) * Math.sin(a), cy - (R + size / 2 + 11) * Math.cos(a));
    }
    g.stroke();
    // balls: ball on site i is at i + shift; it changes colour when it passes the middle of a marked edge
    for (i = 0; i < n; i++) {
      var col = this.c[i];
      if (this.f >= 0.5) col ^= this.dir > 0 ? this.mark[i] : this.mark[(i - 1 + n) % n];
      var b = 2 * Math.PI * (i + shift) / n;
      g.fillStyle = col ? T.s2 : T.s1;
      g.beginPath(); g.arc(cx + R * Math.sin(b), cy - R * Math.cos(b), size / 2, 0, 2 * Math.PI); g.fill();
    }
    g.fillStyle = T["ink-3"]; g.font = "12px " + T.font; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(this.dir > 0 ? "moving clockwise" : "moving anticlockwise", cx, cy - 10);
    g.fillText(this.M + " markers", cx, cy + 10);
    g.restore();
  };

  Kac.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, n = this.n, mu = this.M / n, tEnd = this.steps, x1 = Math.max(2.1 * n, PSL.niceMax(tEnd)), i;
    var pred = { xs: [], ys: [] };
    for (i = 0; i <= 400; i++) { var t = x1 * i / 400; pred.xs.push(t); pred.ys.push(Math.pow(1 - 2 * mu, t)); }
    this.plot = null;
    PSL.lineChart(g, W, H, {
      x0: 0, x1: x1, y0: -1.05, y1: 1.05,
      xLabel: [["steps taken", 0]], yLabel: [["colour difference ", 0], ["Δ", 1]],
      series: [
        { xs: this.ts, ys: this.ds, color: T.s1, label: "exact" },
        { xs: pred.xs, ys: pred.ys, color: T.s2, dash: [5, 4], label: "Boltzmann-like guess" }
      ],
      hoverX: function (t) { return "step " + Math.round(t); }
    }, null);
  };

  Kac.prototype.readouts = function () {
    var even = this.M % 2 === 0;
    return [
      ["Colour difference Δ = (blue − orange)/<i>N</i>", this.delta().toFixed(3)],
      ["Guess (1 − 2μ)<sup><i>t</i></sup>", fmtGuess(Math.pow(1 - 2 * this.M / this.n, this.steps))],
      ["Exact return at step", this.p.shuffle ? "none (markers re-drawn)" : String(even ? this.n : 2 * this.n)]
    ];
  };

  function fmtGuess(v) { return Math.abs(v) >= 0.001 ? v.toFixed(3) : v.toExponential(1); }

  Kac.prototype.clock = function () { return "step " + this.k + (this.dir < 0 ? " ←" : ""); };

  PSL.test.kac = { Kac: Kac };

  PSL.register({
    id: "kac",
    group: "many",
    title: "Kac ring",
    subtitle: "Reversible rules, yet the colours mix",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="17" cy="17" r="10.5"/><circle cx="17" cy="6.5" r="2.4" fill="currentColor" stroke="none"/><circle cx="27.5" cy="17" r="2.4"/><circle cx="17" cy="27.5" r="2.4" fill="currentColor" stroke="none"/><circle cx="6.5" cy="17" r="2.4"/><path d="M23.5 7.5l2-3M9 27l-2 2.6" stroke-linecap="round"/></svg>',
    blurb: "Blue and orange balls step round a ring; fixed markers flip the colour of any ball that passes. The rule is reversible, yet the colours mix, for a while.",
    realTitle: "The ring",
    realNote: "ticks: markers",
    phaseTitle: "Colour difference over time",
    phaseNote: "solid: the ring · dashed: <span style=\"white-space:nowrap\">(1 − 2μ)<sup><i>t</i></sup></span>",
    physics: "physics/kac-ring.md",
    tryThis: [
      "Watch the colour difference follow the dashed guess down to zero. Then keep going: at step N every ball has passed every marker once.",
      "Reverse the velocities at any time: the ring retraces its steps exactly, because nothing here is rounded off.",
      "Tick “Re-draw markers at random every step”: the guess now holds for good, and reversing no longer brings the colours back."
    ],
    params: [
      { id: "n", type: "range", label: "Number of balls <i>N</i>", min: 50, max: 1000, step: 10, value: 200, reset: true, format: function (v) { return String(v); } },
      { id: "mu", type: "range", label: "Fraction of marked edges μ", min: 0.02, max: 0.3, step: 0.01, value: 0.1, reset: true, format: function (v) { return v.toFixed(2); } },
      { id: "shuffle", type: "toggle", label: "Re-draw markers at random every step", value: false, reset: true }
    ],
    create: function () { return new Kac(); }
  });
})();
