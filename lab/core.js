/* Phase Space Lab — shared helpers.
   Plain script, no modules, so the page also works when opened from disk. */
(function () {
  "use strict";
  var PSL = (window.PSL = { systems: [], theme: {}, test: {} });

  PSL.register = function (def) { PSL.systems.push(def); };

  // ============================================================ numbers
  // Seeded random numbers (mulberry32): every Reset draws the same cloud.
  PSL.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  PSL.gauss = function (rnd) {               // Box–Muller, unit variance
    var u = 1 - rnd(), v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  // a mod b, always in [0, b) (also for negative a and round-off at the edge)
  PSL.wrap = function (a, b) {
    var r = a - b * Math.floor(a / b);
    return r >= b ? r - b : r;
  };

  // ============================================================ colour
  function hexRGB(h) {
    h = h.trim().replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gam(c) {
    var v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255);
  }
  function toLab(rgb) {                      // sRGB -> OKLab
    var r = lin(rgb[0]), g = lin(rgb[1]), b = lin(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function toRGB(L) {                        // OKLab -> sRGB
    var l = L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2];
    var m = L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2];
    var s = L[0] - 0.0894841775 * L[1] - 1.2914855480 * L[2];
    l = l * l * l; m = m * m * m; s = s * s * s;
    return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            gam(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
  }
  function mixLab(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function css(rgb, alpha) {
    return alpha === undefined ? "rgb(" + rgb.join(",") + ")" : "rgba(" + rgb.join(",") + "," + alpha + ")";
  }
  PSL.alpha = function (hex, a) { return css(hexRGB(hex), a); };
  // n colours lo -> mid -> hi, interpolated in OKLab (even perceptual steps)
  PSL.diverging = function (lo, mid, hi, n) {
    var A = toLab(hexRGB(lo)), M = toLab(hexRGB(mid)), B = toLab(hexRGB(hi)), out = [];
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      out.push(css(toRGB(t < 0.5 ? mixLab(A, M, t * 2) : mixLab(M, B, t * 2 - 1))));
    }
    return out;
  };
  // n colours from the surface colour towards one hue (for cell shading)
  PSL.sequential = function (surface, hue, n) {
    var A = toLab(hexRGB(surface)), B = toLab(hexRGB(hue)), out = [];
    for (var i = 0; i < n; i++) out.push(css(toRGB(mixLab(A, B, (i + 1) / n))));
    return out;
  };

  PSL.NBIN = 11;                             // colour steps for dots
  PSL.readTheme = function () {
    var cs = getComputedStyle(document.documentElement), T = PSL.theme;
    ["surface", "ink", "ink-2", "ink-3", "rule", "grid", "accent", "lo", "mid", "hi",
     "s1", "s2", "s3", "mark", "sel", "cell"].forEach(function (k) {
      T[k] = cs.getPropertyValue("--" + k).trim();
    });
    T.font = cs.getPropertyValue("--font").trim() || "sans-serif";
    T.mono = cs.getPropertyValue("--mono").trim() || "monospace";
    T.div = PSL.diverging(T.lo, T.mid, T.hi, PSL.NBIN);
    T.cells = PSL.sequential(T.surface, T.cell, 9);
  };
  // value -> colour bin 0..NBIN-1 on the scale [lo, hi]
  PSL.bin = function (v, lo, hi) {
    var b = Math.round((v - lo) / (hi - lo) * (PSL.NBIN - 1));
    return b < 0 ? 0 : b >= PSL.NBIN ? PSL.NBIN - 1 : b;
  };

  // ============================================================ plotting
  // Data box {x0, x1, y0, y1} mapped into a canvas of W x H with margins m.
  function Plot(W, H, box, m) {
    this.W = W; this.H = H; this.b = box; this.m = m;
    this.iw = Math.max(1, W - m.l - m.r); this.ih = Math.max(1, H - m.t - m.b);
    this.sx = this.iw / (box.x1 - box.x0); this.sy = this.ih / (box.y1 - box.y0);
  }
  Plot.prototype.X = function (x) { return this.m.l + (x - this.b.x0) * this.sx; };
  Plot.prototype.Y = function (y) { return this.m.t + (this.b.y1 - y) * this.sy; };
  Plot.prototype.invX = function (px) { return this.b.x0 + (px - this.m.l) / this.sx; };
  Plot.prototype.invY = function (py) { return this.b.y1 - (py - this.m.t) / this.sy; };
  Plot.prototype.clip = function (g) {
    g.beginPath(); g.rect(this.m.l, this.m.t, this.iw, this.ih); g.clip();
  };
  PSL.Plot = Plot;
  PSL.phaseMargins = function (W) {
    return W < 420 ? { l: 40, r: 8, t: 8, b: 34 } : { l: 48, r: 10, t: 10, b: 38 };
  };

  PSL.niceStep = function (span, target) {
    var raw = span / (target || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
  };
  PSL.ticks = function (a, b, target) {
    var s = PSL.niceStep(b - a, target), out = [];
    for (var v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) {
      var w = Math.abs(v) < s * 1e-9 ? 0 : v;
      out.push({ v: w, label: PSL.fmt(w, s) });
    }
    return out;
  };
  PSL.fmt = function (v, step) {
    var d = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9));
    return v.toFixed(d).replace("-", "−");
  };

  // Text with symbols: parts = [["position ", 0], ["x", 1], ["B", 2]]
  // flag 0 = plain, 1 = italic symbol, 2 = subscript.
  PSL.rich = function (g, parts, x, y, align, size) {
    var T = PSL.theme, w = 0, i, fs = size || 12;
    var fonts = [fs + "px " + T.font, "italic " + (fs + 1) + "px Georgia, 'Times New Roman', serif",
                 Math.round(fs * 0.8) + "px " + T.font];
    for (i = 0; i < parts.length; i++) { g.font = fonts[parts[i][1] || 0]; w += g.measureText(parts[i][0]).width; }
    var cx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    g.textAlign = "left";
    for (i = 0; i < parts.length; i++) {
      var f = parts[i][1] || 0;
      g.font = fonts[f];
      g.fillText(parts[i][0], cx, y + (f === 2 ? fs * 0.3 : 0));
      cx += g.measureText(parts[i][0]).width;
    }
  };

  // Axes: o = {xTicks, yTicks, xLabel, yLabel, grid: bool}. Labels are rich-text parts.
  PSL.axes = function (g, P, o) {
    var T = PSL.theme, i, xt = o.xTicks || PSL.ticks(P.b.x0, P.b.x1, o.xTarget),
      yt = o.yTicks || PSL.ticks(P.b.y0, P.b.y1, o.yTarget || 5);
    var L = P.m.l, R = P.m.l + P.iw, Tp = P.m.t, B = P.m.t + P.ih;
    g.save();
    g.lineWidth = 1;
    if (o.grid !== false) {
      g.strokeStyle = T.grid;
      g.beginPath();
      for (i = 0; i < xt.length; i++) { var x = Math.round(P.X(xt[i].v)) + 0.5; if (x > L + 1 && x < R - 1) { g.moveTo(x, Tp); g.lineTo(x, B); } }
      for (i = 0; i < yt.length; i++) { var y = Math.round(P.Y(yt[i].v)) + 0.5; if (y > Tp + 1 && y < B - 1) { g.moveTo(L, y); g.lineTo(R, y); } }
      g.stroke();
    }
    g.strokeStyle = T.rule;
    g.strokeRect(L + 0.5, Tp + 0.5, P.iw - 1, P.ih - 1);
    g.fillStyle = T["ink-3"];
    g.font = "11px " + T.font;
    g.textAlign = "center"; g.textBaseline = "top";
    for (i = 0; i < xt.length; i++) g.fillText(xt[i].label, P.X(xt[i].v), B + 4);
    g.textAlign = "right"; g.textBaseline = "middle";
    for (i = 0; i < yt.length; i++) g.fillText(yt[i].label, L - 5, P.Y(yt[i].v));
    g.fillStyle = T["ink-2"];
    g.textBaseline = "alphabetic";
    if (o.xLabel) PSL.rich(g, o.xLabel, L + P.iw / 2, P.H - 4, "center");
    if (o.yLabel) {
      g.save(); g.translate(11, Tp + P.ih / 2); g.rotate(-Math.PI / 2);
      g.textBaseline = "middle";
      PSL.rich(g, o.yLabel, 0, 0, "center"); g.restore();
    }
    g.restore();
  };

  // Interleaved drawing order: 8 rounds, each draws a share of every colour,
  // so no colour always lands on top of the others.
  PSL.drawOrder = function (bins) {
    var n = bins.length, R = 8, order = new Uint32Array(n), segs = [], k = 0;
    for (var r = 0; r < R; r++) {
      for (var b = 0; b < PSL.NBIN; b++) {
        var s0 = k;
        for (var i = r; i < n; i += R) if (bins[i] === b) order[k++] = i;
        if (k > s0) segs.push(s0, k, b);
      }
    }
    return { order: order, segs: segs };
  };
  PSL.dots = function (g, P, xs, ys, ord, colors, size, alpha) {
    var h = size / 2, X0 = P.m.l - P.b.x0 * P.sx, Y0 = P.m.t + P.b.y1 * P.sy, o = ord.order, s = ord.segs;
    if (alpha !== undefined) g.globalAlpha = alpha;
    for (var j = 0; j < s.length; j += 3) {
      g.fillStyle = colors[s[j + 2]];
      for (var k = s[j]; k < s[j + 1]; k++) {
        var i = o[k];
        g.fillRect(X0 + xs[i] * P.sx - h, Y0 - ys[i] * P.sy - h, size, size);
      }
    }
    g.globalAlpha = 1;
  };
  PSL.dotSize = function (W) { return W < 420 ? 1.6 : 2; };

  // Marker for the copy the user follows.
  PSL.marker = function (g, x, y) {
    var T = PSL.theme;
    g.save();
    g.lineWidth = 2.5; g.strokeStyle = T.surface;
    g.beginPath(); g.arc(x, y, 7, 0, 2 * Math.PI); g.stroke();
    g.lineWidth = 1.6; g.strokeStyle = T.mark;
    g.beginPath(); g.arc(x, y, 7, 0, 2 * Math.PI); g.stroke();
    g.fillStyle = T.sel;
    g.beginPath(); g.arc(x, y, 3.2, 0, 2 * Math.PI); g.fill();
    g.restore();
  };

  // Small colour key: a strip of the diverging ramp with end labels.
  PSL.colorKey = function (g, x, y, w, title, lo, hi) {
    var T = PSL.theme, n = T.div.length, bw = w / n;
    g.save();
    for (var i = 0; i < n; i++) { g.fillStyle = T.div[i]; g.fillRect(x + i * bw, y, Math.ceil(bw), 6); }
    g.fillStyle = T["ink-3"]; g.font = "10.5px " + T.font; g.textBaseline = "top";
    g.textAlign = "left"; g.fillText(lo, x, y + 9);
    g.textAlign = "right"; g.fillText(hi, x + w, y + 9);
    g.textAlign = "center"; g.fillText(title, x + w / 2, y + 9);
    g.restore();
  };

  // ============================================================ coarse graining
  // Count points in an nx x ny grid over box; return the coarse-grained entropy
  //   S = - sum_c P_c ln(P_c / a)   (per copy, in units of k_B; a = cell area),
  // i.e. the Gibbs entropy of the density that is uniform inside each cell.
  // Points outside the box are not counted (callers keep all points inside).
  PSL.coarseEntropy = function (xs, ys, n, box, nx, ny, counts) {
    counts.fill(0);
    var sx = nx / (box.x1 - box.x0), sy = ny / (box.y1 - box.y0), inside = 0, i, c;
    for (i = 0; i < n; i++) {
      var cx = Math.floor((xs[i] - box.x0) * sx), cy = Math.floor((ys[i] - box.y0) * sy);
      if (cx < 0 || cx >= nx || cy < 0 || cy >= ny) continue;
      counts[cy * nx + cx]++; inside++;
    }
    var a = (box.x1 - box.x0) * (box.y1 - box.y0) / (nx * ny), S = 0;
    for (c = 0; c < counts.length; c++) {
      if (counts[c]) { var P = counts[c] / inside; S -= P * Math.log(P / a); }
    }
    return S;
  };

  // Tracks the coarse-grained entropy change of an ensemble over time.
  function EntropyTracker(box, nx, ny) {
    this.box = box; this.nx = nx; this.ny = ny;
    this.counts = new Uint32Array(nx * ny);
    this.reset();
  }
  EntropyTracker.prototype.reset = function () {
    this.ts = []; this.ss = []; this.S0 = null; this.now = 0; this.next = 0; this.dt = 0.02;
  };
  EntropyTracker.prototype.update = function (t, xs, ys, n) {
    if (t < this.next && this.S0 !== null) return;
    var S = PSL.coarseEntropy(xs, ys, n, this.box, this.nx, this.ny, this.counts);
    if (this.S0 === null) this.S0 = S;
    this.now = S - this.S0;
    this.ts.push(t); this.ss.push(this.now);
    this.next = t + this.dt;
    if (this.ts.length > 1600) {             // keep the history light: drop every other sample
      var a = [], b = [];
      for (var i = 0; i < this.ts.length; i += 2) { a.push(this.ts[i]); b.push(this.ss[i]); }
      this.ts = a; this.ss = b; this.dt *= 2;
    }
  };
  // Shade each cell by how full it is (the coarse-grained density).
  EntropyTracker.prototype.drawCells = function (g, P) {
    var T = PSL.theme, nx = this.nx, ny = this.ny, c = this.counts, max = 0, i, j;
    for (i = 0; i < c.length; i++) if (c[i] > max) max = c[i];
    if (!max) return;
    var bx = this.box, cw = (bx.x1 - bx.x0) / nx, ch = (bx.y1 - bx.y0) / ny, n = T.cells.length;
    for (j = 0; j < ny; j++) {
      for (i = 0; i < nx; i++) {
        var v = c[j * nx + i];
        if (!v) continue;
        g.fillStyle = T.cells[Math.min(n - 1, Math.floor(v / max * n))];
        var x0 = P.X(bx.x0 + i * cw), x1 = P.X(bx.x0 + (i + 1) * cw);
        var y0 = P.Y(bx.y0 + (j + 1) * ch), y1 = P.Y(bx.y0 + j * ch);
        g.fillRect(x0, y0, x1 - x0 + 0.5, y1 - y0 + 0.5);
      }
    }
    g.strokeStyle = PSL.alpha(T["ink-3"], 0.25); g.lineWidth = 1;
    g.beginPath();
    for (i = 0; i <= nx; i++) { var x = Math.round(P.X(bx.x0 + i * cw)) + 0.5; g.moveTo(x, P.Y(bx.y1)); g.lineTo(x, P.Y(bx.y0)); }
    for (j = 0; j <= ny; j++) { var y = Math.round(P.Y(bx.y0 + j * ch)) + 0.5; g.moveTo(P.X(bx.x0), y); g.lineTo(P.X(bx.x1), y); }
    g.stroke();
  };
  PSL.EntropyTracker = EntropyTracker;

  // ============================================================ line chart
  // spec = {x0, x1, y0, y1, xLabel, yLabel, series: [{xs, ys, color, dash, label, step}],
  //         refs: [{y, label}]}. hover = pointer x in CSS px or null.
  PSL.lineChart = function (g, W, H, spec, hover) {
    var T = PSL.theme, named = spec.series.filter(function (S) { return S.label; });
    var m = { l: 46, r: 14, t: named.length > 1 ? 26 : 12, b: 34 };
    var P = new Plot(W, H, { x0: spec.x0, x1: spec.x1, y0: spec.y0, y1: spec.y1 }, m);
    g.clearRect(0, 0, W, H);
    PSL.axes(g, P, { xLabel: spec.xLabel, yLabel: spec.yLabel, xTarget: W < 420 ? 4 : 6, yTarget: 4 });
    g.save(); P.clip(g);
    var i, s, k;
    (spec.refs || []).forEach(function (r) {
      g.strokeStyle = T["ink-3"]; g.lineWidth = 1; g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(P.m.l, P.Y(r.y)); g.lineTo(P.m.l + P.iw, P.Y(r.y)); g.stroke();
      g.setLineDash([]);
      g.fillStyle = T["ink-3"]; g.font = "11px " + T.font; g.textAlign = "left"; g.textBaseline = "bottom";
      g.fillText(r.label, P.m.l + 6, P.Y(r.y) - 3);
    });
    for (s = 0; s < spec.series.length; s++) {
      var S = spec.series[s];
      if (!S.xs.length) continue;
      g.strokeStyle = S.color; g.lineWidth = 2; g.lineJoin = "round";
      g.setLineDash(S.dash || []);
      g.beginPath();
      for (k = 0; k < S.xs.length; k++) {
        var X = P.X(S.xs[k]), Y = P.Y(S.ys[k]);
        if (k === 0) g.moveTo(X, Y);
        else if (S.step) { g.lineTo(X, P.Y(S.ys[k - 1])); g.lineTo(X, Y); }
        else g.lineTo(X, Y);
      }
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
    // legend (only for two or more series), above the plot, text ink with colour swatches
    if (named.length > 1) {
      g.font = "11px " + T.font; g.textBaseline = "middle"; g.textAlign = "left";
      var lx = P.m.l + 2, ly = 9;
      named.forEach(function (S) {
        g.strokeStyle = S.color; g.lineWidth = 2; g.setLineDash(S.dash || []);
        g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + 16, ly); g.stroke(); g.setLineDash([]);
        g.fillStyle = T["ink-2"]; g.fillText(S.label, lx + 21, ly);
        lx += 21 + g.measureText(S.label).width + 14;
      });
    }
    // hover: crosshair and the value of each series at that time
    if (hover !== null && hover !== undefined && hover >= P.m.l && hover <= P.m.l + P.iw) {
      var tx = P.invX(hover), lines = [];
      g.strokeStyle = T["ink-3"]; g.lineWidth = 1;
      g.beginPath(); g.moveTo(hover + 0.5, P.m.t); g.lineTo(hover + 0.5, P.m.t + P.ih); g.stroke();
      for (s = 0; s < spec.series.length; s++) {
        var Sx = spec.series[s];
        if (!Sx.xs.length || tx < Sx.xs[0] || tx > Sx.xs[Sx.xs.length - 1]) continue;
        var lo = 0, hi = Sx.xs.length - 1;
        while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (Sx.xs[mid] <= tx) lo = mid; else hi = mid; }
        var j = Math.abs(Sx.xs[hi] - tx) < Math.abs(Sx.xs[lo] - tx) ? hi : lo, yv = Sx.ys[j];
        if (Sx.step) j = lo, yv = Sx.ys[lo];
        g.fillStyle = Sx.color;
        g.beginPath(); g.arc(P.X(Sx.xs[j]), P.Y(yv), 4, 0, 2 * Math.PI); g.fill();
        lines.push([Sx.color, (Sx.label ? Sx.label + ": " : "") + yv.toFixed(3)]);
      }
      if (lines.length) {
        g.font = "11.5px " + T.font;
        var head = (spec.hoverX ? spec.hoverX(tx) : "t = " + tx.toFixed(2));
        var bw = g.measureText(head).width;
        lines.forEach(function (l) { bw = Math.max(bw, g.measureText(l[1]).width + 14); });
        bw += 14;
        var bh = 18 * (lines.length + 1) + 6, bx = hover + 10, by = P.m.t + 4;
        if (bx + bw > W - 2) bx = hover - 10 - bw;
        g.fillStyle = T.surface; g.strokeStyle = T.rule;
        g.fillRect(bx, by, bw, bh); g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
        g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = T["ink-2"];
        g.fillText(head, bx + 7, by + 12);
        lines.forEach(function (l, n) {
          var yy = by + 12 + 18 * (n + 1);
          g.fillStyle = l[0]; g.fillRect(bx + 7, yy - 4, 8, 8);
          g.fillStyle = T.ink; g.fillText(l[1], bx + 20, yy);
        });
      }
    }
    return P;
  };

  // A nice upper limit for an axis that must show values up to v.
  PSL.niceMax = function (v) {
    if (!(v > 0)) return 1;
    var s = PSL.niceStep(v, 4);
    return Math.ceil(v / s * 1.0001) * s;
  };
})();
