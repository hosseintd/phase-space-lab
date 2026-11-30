/* Bouncing ball: free fall y'' = -g, impacts v -> -e v (coefficient of restitution e).
   Optional quadratic air drag y'' = -g - k v|v|, solved in closed form on each leg
   (tan while rising, tanh while falling). Without drag every flight is an exact
   parabola, and the ball settles after the finite (Zeno) time
   T = sqrt(2h/g)(1+e)/(1-e), which is handled exactly. Units: metres, seconds. */
(function () {
  "use strict";
  var PSL = window.PSL;
  var G = 9.81, H0 = 1, N = 2000, NB = 160, SEED = 20260925, RATE = 0.5;
  var V_REST = 1e-7;                         // launch speed below which a ball is at rest
  var VMAX = 1.05 * Math.sqrt(2 * G * H0);

  // --- no drag: exact parabolas, exact Zeno settling
  function impactSpeed(y, v) { return Math.sqrt(v * v + 2 * G * y); }
  function timeToImpact(y, v) { return (v + impactSpeed(y, v)) / G; }
  function remainingSettle(y, v, e) {
    if (e >= 1) return Infinity;
    return timeToImpact(y, v) + 2 * e * impactSpeed(y, v) / (G * (1 - e));
  }
  function stepFlat(s, dt, e) {
    var left = dt, hits = 0;
    while (left > 0) {
      if (left >= remainingSettle(s.y, s.v, e)) { s.y = 0; s.v = 0; return hits; }
      var tau = timeToImpact(s.y, s.v), h = Math.min(tau, left);
      var vn = s.v - G * h;
      if (tau <= left) { s.y = 0; s.v = -e * vn; hits++; }
      else { s.y = s.y + s.v * h - 0.5 * G * h * h; s.v = vn; }
      left -= h;
    }
    return hits;
  }

  // --- quadratic drag: closed-form legs
  function fallImpactSpeed(y, s0, k, vt) {
    return Math.sqrt(s0 * s0 * Math.exp(-2 * k * y) - vt * vt * Math.expm1(-2 * k * y));
  }
  function stepDrag(s, dt, e, k) {
    if (s.y === 0 && s.v === 0) return 0;    // already at rest
    var vt = Math.sqrt(G / k), left = dt, hits = 0, guard = 0;
    while (left > 0) {
      if (++guard > 200000) throw new Error("stepDrag: more than 200000 impacts in one step");
      if (s.v > 0) {                         // rising leg
        var th0 = Math.atan(s.v / vt), ta = th0 * vt / G;
        if (left < ta) {
          var th = th0 - G * left / vt;
          s.y += Math.log(Math.cos(th) / Math.cos(th0)) / k;
          s.v = vt * Math.tan(th);
          return hits;
        }
        s.y += Math.log1p((s.v / vt) * (s.v / vt)) / (2 * k);
        s.v = 0; left -= ta;
      } else {                               // falling leg
        var s0 = -s.v, ph0 = Math.atanh(s0 / vt);
        var si = fallImpactSpeed(s.y, s0, k, vt);
        var ti = (Math.atanh(si / vt) - ph0) * vt / G;
        if (left < ti) {
          var ph = ph0 + G * left / vt;
          s.y -= Math.log(Math.cosh(ph) / Math.cosh(ph0)) / k;
          s.v = -vt * Math.tanh(ph);
          return hits;
        }
        left -= ti; hits++;
        s.y = 0; s.v = e * si;
        if (s.v < V_REST) { s.v = 0; return hits; }
      }
    }
    return hits;
  }
  function step(s, dt, e, k) { return k > 0 ? stepDrag(s, dt, e, k) : stepFlat(s, dt, e); }

  // Orbit of a ball released from rest at h, arc by arc (faint guide in the phase plot).
  function orbit(h0, e, k) {
    var arcs = [], n = 60, vt = k > 0 ? Math.sqrt(G / k) : 0, u0 = Math.sqrt(2 * G * h0);
    function fall(y0) {
      var pts = [], si, i, t, T;
      if (k === 0) {
        si = Math.sqrt(2 * G * y0); T = si / G;
        for (i = 0; i <= n; i++) { t = T * i / n; pts.push([y0 - 0.5 * G * t * t, -G * t]); }
      } else {
        si = fallImpactSpeed(y0, 0, k, vt); T = Math.atanh(si / vt) * vt / G;
        for (i = 0; i <= n; i++) {
          var ph = G * (T * i / n) / vt;
          pts.push([y0 - Math.log(Math.cosh(ph)) / k, -vt * Math.tanh(ph)]);
        }
      }
      pts[pts.length - 1] = [0, -si];
      return { pts: pts, si: si };
    }
    function rise(v0) {
      var pts = [], i, t, T, Hh;
      if (k === 0) {
        T = v0 / G; Hh = v0 * v0 / (2 * G);
        for (i = 0; i <= n; i++) { t = T * i / n; pts.push([v0 * t - 0.5 * G * t * t, v0 - G * t]); }
      } else {
        var th0 = Math.atan(v0 / vt); T = th0 * vt / G; Hh = Math.log1p((v0 / vt) * (v0 / vt)) / (2 * k);
        for (i = 0; i <= n; i++) {
          var th = th0 - G * (T * i / n) / vt;
          pts.push([Math.log(Math.cos(th) / Math.cos(th0)) / k, vt * Math.tan(th)]);
        }
      }
      return { pts: pts, H: Hh };
    }
    var f = fall(h0);
    arcs.push(f.pts);
    for (var b = 0; b < 60; b++) {
      var vOut = e * f.si;
      if (vOut < 0.004 * u0) break;
      var r = rise(vOut);
      f = fall(r.H);
      arcs.push(r.pts.concat(f.pts));
    }
    return arcs;
  }

  function shoelace(ys, vs) {
    var a = 0, n = ys.length;
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; a += ys[i] * vs[j] - ys[j] * vs[i]; }
    return Math.abs(a) / 2;
  }

  function Ball() {}

  Ball.prototype.reset = function () {
    // starting set: an elliptical cloud centred at (0.6 h0, 0)
    var cy = 0.6 * H0, dy = 0.055 * H0, dv = 0.30 * Math.sqrt(H0), rnd = PSL.rng(SEED), ys = [], vs = [], by = [], bv = [], i;
    for (i = 0; i < N; i++) {
      var r = Math.sqrt(rnd()), a = 2 * Math.PI * rnd();
      ys.push(cy + dy * r * Math.cos(a)); vs.push(dv * r * Math.sin(a));
    }
    for (i = 0; i < NB; i++) {
      var th = 2 * Math.PI * i / NB;
      by.push(cy + dy * Math.cos(th)); bv.push(dv * Math.sin(th));
    }
    this.load(ys, vs, by, bv);
  };

  Ball.prototype.load = function (ys, vs, by, bv) {
    var n = ys.length, i;
    this.n = n;
    this.y = new Float64Array(ys); this.v = new Float64Array(vs);
    this.by = new Float64Array(by); this.bv = new Float64Array(bv);
    this.hits = new Uint32Array(n); this.bhits = new Uint32Array(by.length);
    var lo = Infinity, hi = -Infinity;
    for (i = 0; i < n; i++) { lo = Math.min(lo, this.v[i]); hi = Math.max(hi, this.v[i]); }
    this.bins = new Uint8Array(n);
    for (i = 0; i < n; i++) this.bins[i] = PSL.bin(this.v[i], lo, hi);
    this.ord = PSL.drawOrder(this.bins);
    this.view = { x0: -0.03 * H0, x1: 1.05 * H0, y0: -VMAX, y1: VMAX };
    this.area0 = shoelace(this.by, this.bv);
    this.areaNow = 1; this.intact = true;
    this.t = 0;
    this.ts = [0]; this.as = [1]; this.refs = [1]; this.next = 0.01;
    // the cloud centre's orbit, as a faint guide (it starts at rest at 0.6 h0)
    this.guide = orbit(0.6 * H0, this.p.e, this.p.k);
    this.show = [];
    for (i = 0; i < 64; i++) this.show.push(Math.floor((i + 0.5) * n / 64));
  };

  Ball.prototype.onParam = function () { this.guide = orbit(0.6 * H0, this.p.e, this.p.k); };

  var tmp = { y: 0, v: 0 };
  Ball.prototype.advance = function (dt) {
    var h = dt * RATE, e = this.p.e, k = this.p.k, i;
    for (i = 0; i < this.n; i++) {
      tmp.y = this.y[i]; tmp.v = this.v[i];
      this.hits[i] += step(tmp, h, e, k);
      this.y[i] = tmp.y; this.v[i] = tmp.v;
    }
    for (i = 0; i < this.by.length; i++) {
      tmp.y = this.by[i]; tmp.v = this.bv[i];
      this.bhits[i] += step(tmp, h, e, k);
      this.by[i] = tmp.y; this.bv[i] = tmp.v;
    }
    this.t += h;
    // While part of the outline has hit the floor and part has not, the outline is
    // torn at the floor and its area means nothing: keep the last clean value.
    this.intact = true;
    for (i = 1; i < this.bhits.length; i++) if (this.bhits[i] !== this.bhits[0]) { this.intact = false; break; }
    if (this.intact) this.areaNow = shoelace(this.by, this.bv) / this.area0;
    if (this.t >= this.next) {
      this.ts.push(this.t); this.as.push(this.areaNow);
      this.refs.push(Math.pow(e, 2 * this.bhits[0]));
      this.next = this.t + 0.01;
      if (this.ts.length > 3000) { this.ts.splice(0, 1); this.as.splice(0, 1); this.refs.splice(0, 1); }
    }
  };

  Ball.prototype.reverse = function () {
    for (var i = 0; i < this.n; i++) this.v[i] = -this.v[i];
    for (i = 0; i < this.bv.length; i++) this.bv[i] = -this.bv[i];
    return "Velocities reversed at t = " + this.t.toFixed(2) + " s";
  };

  Ball.prototype.drawSet = function (ya, yb, va, vb) {
    ya = Math.max(0, ya); yb = Math.min(H0, yb); va = Math.max(-VMAX, va); vb = Math.min(VMAX, vb);
    if (yb - ya < 0.005 || vb - va < 0.02) return;
    var rnd = PSL.rng(SEED + 99), ys = [], vs = [], by = [], bv = [], i, m = NB / 4;
    for (i = 0; i < N; i++) { ys.push(ya + (yb - ya) * rnd()); vs.push(va + (vb - va) * rnd()); }
    for (i = 0; i < m; i++) { by.push(ya + (yb - ya) * i / m); bv.push(va); }
    for (i = 0; i < m; i++) { by.push(yb); bv.push(va + (vb - va) * i / m); }
    for (i = 0; i < m; i++) { by.push(yb - (yb - ya) * i / m); bv.push(vb); }
    for (i = 0; i < m; i++) { by.push(ya); bv.push(vb - (vb - va) * i / m); }
    this.load(ys, vs, by, bv);
  };

  Ball.prototype.nearest = function (P, px, py) {
    var best = -1, bd = 144;
    for (var i = 0; i < this.n; i++) {
      var dx = P.X(this.y[i]) - px, dy = P.Y(this.v[i]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };

  // --------------------------------------------------------------- drawing
  Ball.prototype.drawReal = function (g, W, H) {
    var T = PSL.theme, floorY = H - 34, top = 26, s = (floorY - top) / H0, x0 = 40, x1 = W - 20, k, i;
    g.save();
    // ruler
    g.strokeStyle = T["ink-3"]; g.fillStyle = T["ink-3"]; g.lineWidth = 1;
    g.beginPath(); g.moveTo(28, floorY); g.lineTo(28, top);
    for (k = 0; k <= 4; k++) { var yy = floorY - k * 0.25 * H0 * s; g.moveTo(24, yy); g.lineTo(32, yy); }
    g.stroke();
    g.font = "10.5px " + T.font; g.textAlign = "left"; g.textBaseline = "middle";
    g.fillText("1 m", 2, top - 10);
    // balls (a sample of the copies, spread out sideways)
    for (k = 0; k < this.show.length; k++) {
      i = this.show[k];
      var bx = x0 + (x1 - x0) * (k + 0.5) / this.show.length;
      g.fillStyle = T.div[this.bins[i]];
      g.beginPath(); g.arc(bx, floorY - 4.5 - this.y[i] * s, 4.5, 0, 2 * Math.PI); g.fill();
    }
    if (this.sel >= 0) PSL.marker(g, (x0 + x1) / 2, floorY - 4.5 - this.y[this.sel] * s);
    g.strokeStyle = T.ink; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x0 - 8, floorY + 1); g.lineTo(x1 + 4, floorY + 1); g.stroke();
    g.fillStyle = T["ink-3"]; g.textAlign = "center"; g.textBaseline = "top";
    g.fillText("floor", (x0 + x1) / 2, floorY + 8);
    g.restore();
  };

  Ball.prototype.drawPhase = function (g, W, H) {
    var T = PSL.theme, P = new PSL.Plot(W, H, this.view, PSL.phaseMargins(W)), i, j;
    this.plot = P;
    PSL.axes(g, P, { xLabel: [["height ", 0], ["y", 1], [" (m)", 0]], yLabel: [["velocity ", 0], ["v", 1], [" (m/s)", 0]], xTarget: 5 });
    g.save(); P.clip(g);
    // guide: the orbit of the cloud centre; break the line at impacts (v jumps up)
    g.strokeStyle = PSL.alpha(T["ink-3"], 0.45); g.lineWidth = 1;
    for (i = 0; i < this.guide.length; i++) {
      var arc = this.guide[i];
      g.beginPath();
      for (j = 0; j < arc.length; j++) {
        if (j && arc[j][1] > arc[j - 1][1] + 1e-12) g.moveTo(P.X(arc[j][0]), P.Y(arc[j][1]));
        else if (j) g.lineTo(P.X(arc[j][0]), P.Y(arc[j][1]));
        else g.moveTo(P.X(arc[j][0]), P.Y(arc[j][1]));
      }
      g.stroke();
    }
    PSL.dots(g, P, this.y, this.v, this.ord, T.div, PSL.dotSize(W));
    if (this.intact) {                       // the outline whose area is measured
      g.strokeStyle = T.ink; g.lineWidth = 1.2;
      g.beginPath();
      for (i = 0; i <= this.by.length; i++) {
        var q = i % this.by.length;
        if (i) g.lineTo(P.X(this.by[q]), P.Y(this.bv[q])); else g.moveTo(P.X(this.by[q]), P.Y(this.bv[q]));
      }
      g.stroke();
    }
    g.restore();
    if (this.sel >= 0) PSL.marker(g, P.X(this.y[this.sel]), P.Y(this.v[this.sel]));
  };

  Ball.prototype.drawChart = function (g, W, H, hover) {
    var T = PSL.theme, tEnd = this.ts[this.ts.length - 1], series = [{ xs: this.ts, ys: this.as, color: T.s1, label: "measured" }];
    if (this.p.k === 0) series.push({ xs: this.ts, ys: this.refs, color: T.s2, dash: [5, 4], label: "e²ⁿ (no drag)", step: true });
    PSL.lineChart(g, W, H, {
      x0: Math.max(0, tEnd - 6), x1: Math.max(PSL.niceMax(Math.max(2, tEnd)), 2), y0: 0, y1: 1.05,
      xLabel: [["time ", 0], ["t", 1], [" (s)", 0]], yLabel: [["area / starting area", 0]],
      series: series, hoverX: function (t) { return "t = " + t.toFixed(2) + " s"; }
    }, hover);
  };

  Ball.prototype.readouts = function () {
    var nb = this.bhits[0], r = [
      ["Impacts so far", this.intact ? String(nb) : nb + "–" + (nb + 1)],
      ["Area / starting area", this.areaNow.toFixed(4) + (this.intact ? "" : " (held)")]
    ];
    if (this.p.k === 0) r.push(["No-drag rule <i>e</i><sup>2<i>n</i></sup>", Math.pow(this.p.e, 2 * nb).toFixed(4)]);
    return r;
  };

  Ball.prototype.clock = function () { return "t = " + this.t.toFixed(2) + " s"; };

  PSL.test.ball = { stepFlat: stepFlat, stepDrag: stepDrag, G: G };

  PSL.register({
    id: "ball",
    group: "ensemble",
    title: "Bouncing ball",
    subtitle: "Losing energy at every bounce shrinks the cloud",
    icon: '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 29h26" stroke-linecap="round"/><path d="M6 27c2-14 6-14 8 0c1.5-8 4.5-8 6 0c1-4 3-4 4 0" stroke-dasharray="2 2.4"/><circle cx="26.5" cy="25.5" r="3" fill="currentColor" stroke="none"/></svg>',
    blurb: "Copies of a ball bounce on a floor and keep only part of their speed each time. Energy is lost, so the cloud's area in phase space shrinks.",
    realTitle: "Real space",
    realNote: "64 of the copies, spread sideways",
    phaseTitle: "Phase space",
    phaseNote: "colour: <span class=\"key\"></span> starting velocity · black: outline",
    drawHint: "Drag on the phase plot to draw your own starting set. Click a dot to follow that copy. Grey: the path of the cloud's centre.",
    physics: "physics/bouncing-ball.md",
    tryThis: [
      "Press play and compare the measured area with the dashed line after each bounce.",
      "Set e = 1: nothing is lost and the area stays the same, as Liouville's theorem says.",
      "Reverse the velocities after a few bounces: with e < 1 the ball does not go back where it came from."
    ],
    params: [
      { id: "e", type: "range", label: "Bounciness <i>e</i>", min: 0.5, max: 1, step: 0.01, value: 0.8, reset: true, format: function (v) { return v.toFixed(2); },
        hint: "Fraction of the speed kept at each bounce." },
      { id: "k", type: "range", label: "Air drag <i>k</i> (1/m)", min: 0, max: 1, step: 0.01, value: 0, reset: true, format: function (v) { return v.toFixed(2); } }
    ],
    create: function () { return new Ball(); }
  });
})();
