/* Phase Space Lab — the bench: system picker, controls, settings, main loop.
   Each system (lab/sys-*.js) registers itself with PSL.register({...}). */
(function () {
  "use strict";
  var PSL = window.PSL;
  var REPO = "https://github.com/hosseintd/phase-space-lab/blob/main/";
  function $(id) { return document.getElementById(id); }

  var C = { real: $("real"), phase: $("phase"), chart: $("chart") };
  var st = { def: null, sim: null, playing: true, speed: 1, last: 0, drag: null,
             hover: null, dirty: true, roNext: 0 };

  var ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/></svg>';

  // Size a canvas to its CSS box at the device pixel ratio; return a 2D context in CSS px.
  function fit(c) {
    var r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    return { g: g, W: W, H: H };
  }

  // ------------------------------------------------------------ picker
  var GROUPS = [["ensemble", "One system, many copies"], ["many", "Many particles at once"]];
  function buildPicker() {
    var nav = $("picker");
    GROUPS.forEach(function (gr) {
      var defs = PSL.systems.filter(function (d) { return d.group === gr[0]; });
      if (!defs.length) return;
      var h = document.createElement("h2");
      h.textContent = gr[1];
      nav.appendChild(h);
      defs.forEach(function (d) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "exp"; b.dataset.id = d.id;
        b.innerHTML = d.icon + "<div><b></b><span></span></div>";
        b.querySelector("b").textContent = d.title;
        b.querySelector("span").textContent = d.subtitle;
        b.addEventListener("click", function () { select(d.id); });
        nav.appendChild(b);
      });
    });
  }

  // ------------------------------------------------------------ select a system
  function select(id) {
    var def = PSL.systems.filter(function (d) { return d.id === id; })[0] || PSL.systems[0];
    st.def = def;
    st.sim = def.create();
    st.sim.p = {};
    def.params.forEach(function (pd) { st.sim.p[pd.id] = pd.value; });
    st.sim.sel = -1;
    st.hover = null; st.drag = null;
    Array.prototype.forEach.call(document.querySelectorAll(".exp"), function (b) {
      b.setAttribute("aria-current", b.dataset.id === def.id ? "true" : "false");
    });
    $("sys-title").textContent = def.title;
    $("sys-blurb").textContent = def.blurb;
    $("real-title").textContent = def.realTitle;
    $("phase-title").textContent = def.phaseTitle;
    $("real-note").innerHTML = def.realNote || "";
    $("phase-note").innerHTML = def.phaseNote || "";
    $("try").innerHTML = "";
    def.tryThis.forEach(function (s) {
      var li = document.createElement("li");
      li.textContent = s;
      $("try").appendChild(li);
    });
    $("physics-link").href = REPO + def.physics;
    $("reverse").hidden = !st.sim.reverse;
    $("reverse-label").textContent = def.reverseLabel || "Reverse velocities";
    C.phase.style.cursor = st.sim.drawSet ? "crosshair" : "default";
    buildParams();
    resetSim();
    if (location.hash !== "#" + def.id) history.replaceState(null, "", "#" + def.id);
    document.title = def.title + " · Phase Space Lab";
  }

  function resetSim() {
    st.sim.reset();
    st.sim.sel = -1;
    $("badge").textContent = "";
    st.dirty = true;
    updateReadouts(true);
  }

  // ------------------------------------------------------------ settings
  function buildParams() {
    var box = $("params"), def = st.def, sim = st.sim;
    box.innerHTML = "<h3>Settings</h3>";
    def.params.forEach(function (pd) {
      var wrap = document.createElement("div");
      wrap.className = "param";
      if (pd.type === "choice") {
        var cap = document.createElement("label");
        cap.textContent = pd.label;
        var seg = document.createElement("div");
        seg.className = "seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", pd.label);
        pd.options.forEach(function (o) {
          var b = document.createElement("button");
          b.type = "button"; b.textContent = o.label; b.dataset.v = String(o.v);
          if (o.title) b.title = o.title;
          b.setAttribute("aria-pressed", String(String(sim.p[pd.id]) === String(o.v)));
          b.addEventListener("click", function () {
            Array.prototype.forEach.call(seg.children, function (x) {
              x.setAttribute("aria-pressed", String(x === b));
            });
            setParam(pd, o.v);
          });
          seg.appendChild(b);
        });
        wrap.appendChild(cap); wrap.appendChild(seg);
      } else if (pd.type === "range") {
        var lab = document.createElement("label");
        var name = document.createElement("span"); name.innerHTML = pd.label;
        var out = document.createElement("output");
        var inp = document.createElement("input");
        inp.type = "range"; inp.min = pd.min; inp.max = pd.max; inp.step = pd.step; inp.value = sim.p[pd.id];
        inp.setAttribute("aria-label", name.textContent);
        out.textContent = pd.format(sim.p[pd.id]);
        inp.addEventListener("input", function () {
          var v = parseFloat(inp.value);
          out.textContent = pd.format(v);
          setParam(pd, v);
        });
        lab.appendChild(name); lab.appendChild(out);
        wrap.appendChild(lab); wrap.appendChild(inp);
      } else if (pd.type === "toggle") {
        var tl = document.createElement("label");
        tl.className = "toggle";
        var cb = document.createElement("input");
        cb.type = "checkbox"; cb.checked = !!sim.p[pd.id];
        cb.addEventListener("change", function () { setParam(pd, cb.checked); });
        var tx = document.createElement("span"); tx.innerHTML = pd.label;
        tl.appendChild(cb); tl.appendChild(tx);
        wrap.appendChild(tl);
      } else {
        throw new Error("unknown parameter type: " + pd.type);
      }
      if (pd.hint) {
        var h = document.createElement("p"); h.className = "hint"; h.innerHTML = pd.hint;
        wrap.appendChild(h);
      }
      box.appendChild(wrap);
    });
    if (def.drawHint) {
      var p = document.createElement("p"); p.className = "hint"; p.innerHTML = def.drawHint;
      box.appendChild(p);
    }
  }

  function setParam(pd, v) {
    st.sim.p[pd.id] = v;
    if (pd.reset) resetSim();
    else if (st.sim.onParam) st.sim.onParam(pd.id, v);
    st.dirty = true;
    updateReadouts(true);
  }

  // ------------------------------------------------------------ controls
  function drawPlay() {
    $("play").innerHTML = st.playing ? ICON_PAUSE + "Pause" : ICON_PLAY + "Play";
    $("play").title = (st.playing ? "Pause" : "Play") + " (Space)";
  }
  function togglePlay() { st.playing = !st.playing; drawPlay(); }
  function reverse() {
    if (!st.sim.reverse) return;
    $("badge").textContent = st.sim.reverse() || "";
    st.dirty = true;
    updateReadouts(true);
  }
  function fmtSpeed(s) {
    var t = s >= 1 ? s.toFixed(1) : s.toFixed(2);
    if (t.indexOf(".") >= 0) t = t.replace(/0+$/, "").replace(/\.$/, "");
    return t + "×";
  }

  $("play").addEventListener("click", togglePlay);
  $("reset").addEventListener("click", resetSim);
  $("reverse").addEventListener("click", reverse);
  $("speed").addEventListener("input", function () {
    st.speed = Math.pow(2, parseFloat(this.value));
    $("speed-out").textContent = fmtSpeed(st.speed);
  });
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest("input, button, textarea, select, a")) return;
    if (e.key === " ") { e.preventDefault(); togglePlay(); }
    else if (e.key === "r" || e.key === "R") resetSim();
    else if (e.key === "v" || e.key === "V") reverse();
  });

  // ------------------------------------------------------------ pointer on the phase panel
  // Drag: draw a new starting set (rectangle). Click: follow the nearest copy.
  function local(e, c) {
    var r = c.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  C.phase.addEventListener("pointerdown", function (e) {
    if (!st.sim.plot) return;
    var q = local(e, C.phase);
    st.drag = { x0: q[0], y0: q[1], x1: q[0], y1: q[1] };
    C.phase.setPointerCapture(e.pointerId);
  });
  C.phase.addEventListener("pointermove", function (e) {
    if (!st.drag) return;
    var q = local(e, C.phase);
    st.drag.x1 = q[0]; st.drag.y1 = q[1];
    st.dirty = true;
  });
  C.phase.addEventListener("pointerup", function () {
    var d = st.drag, P = st.sim.plot;
    st.drag = null;
    if (!d || !P) return;
    if (Math.abs(d.x1 - d.x0) < 5 && Math.abs(d.y1 - d.y0) < 5) {
      if (st.sim.nearest) st.sim.sel = st.sim.nearest(P, d.x0, d.y0);
    } else if (st.sim.drawSet) {
      st.sim.drawSet(P.invX(Math.min(d.x0, d.x1)), P.invX(Math.max(d.x0, d.x1)),
                     P.invY(Math.max(d.y0, d.y1)), P.invY(Math.min(d.y0, d.y1)));
      st.sim.sel = -1;
      $("badge").textContent = "";
    }
    st.dirty = true;
    updateReadouts(true);
  });
  C.phase.addEventListener("pointercancel", function () { st.drag = null; st.dirty = true; });

  C.chart.addEventListener("pointermove", function (e) { st.hover = local(e, C.chart)[0]; st.dirty = true; });
  C.chart.addEventListener("pointerleave", function () { st.hover = null; st.dirty = true; });

  // ------------------------------------------------------------ drawing
  function rubberBand(g) {
    var d = st.drag, T = PSL.theme;
    if (!d || !st.sim.drawSet || (Math.abs(d.x1 - d.x0) < 5 && Math.abs(d.y1 - d.y0) < 5)) return;
    var x = Math.min(d.x0, d.x1), y = Math.min(d.y0, d.y1), w = Math.abs(d.x1 - d.x0), h = Math.abs(d.y1 - d.y0);
    g.save();
    g.fillStyle = PSL.alpha(T.accent, 0.12); g.fillRect(x, y, w, h);
    g.strokeStyle = T.accent; g.lineWidth = 1.5; g.setLineDash([5, 4]);
    g.strokeRect(x + 0.5, y + 0.5, w, h);
    g.restore();
  }

  function render() {
    var a = fit(C.real), b = fit(C.phase);
    st.sim.drawReal(a.g, a.W, a.H);
    st.sim.drawPhase(b.g, b.W, b.H);
    rubberBand(b.g);
    var wrap = $("chart-wrap");
    if (st.sim.drawChart) {
      wrap.hidden = false;
      var c = fit(C.chart);
      st.sim.drawChart(c.g, c.W, c.H, st.hover);
    } else {
      wrap.hidden = true;
    }
  }

  function updateReadouts(force) {
    var now = performance.now();
    if (!force && now < st.roNext) return;
    st.roNext = now + 120;
    var ro = st.sim.readouts(), box = $("readouts");
    if (box.children.length !== ro.length) {
      box.innerHTML = ro.map(function () { return '<div class="ro"><span></span><b></b></div>'; }).join("");
    }
    ro.forEach(function (r, i) {
      var el = box.children[i];
      if (el.firstChild.innerHTML !== r[0]) el.firstChild.innerHTML = r[0];
      el.lastChild.textContent = r[1];
    });
    $("clock").textContent = st.sim.clock();
  }

  function frame(now) {
    var dt = st.last ? (now - st.last) / 1000 : 0;
    st.last = now;
    if (dt > 0.1) dt = 0.1;                  // after a background tab: do not jump ahead
    if (st.playing && dt > 0) { st.sim.advance(dt * st.speed); st.dirty = true; }
    if (st.dirty) { render(); st.dirty = false; }
    updateReadouts(false);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ start
  PSL.readTheme();
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      PSL.readTheme();
      if (st.sim.onTheme) st.sim.onTheme();
      st.dirty = true;
    });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) st.playing = false;
  }
  buildPicker();
  drawPlay();
  select(location.hash.slice(1));
  window.addEventListener("hashchange", function () {
    var id = location.hash.slice(1);
    if (!st.def || id !== st.def.id) select(id);
  });
  if (window.ResizeObserver) new ResizeObserver(function () { st.dirty = true; }).observe(document.body);
  requestAnimationFrame(frame);

  // Hooks for the checks in verify/ (they drive the page in a headless browser).
  PSL.app = {
    state: st, select: select, reset: resetSim, reverse: reverse,
    render: function () { render(); updateReadouts(true); },
    setParam: function (id, v) {
      var pd = st.def.params.filter(function (q) { return q.id === id; })[0];
      if (!pd) throw new Error("no parameter " + id);
      setParam(pd, v);
    },
    pause: function () { st.playing = false; drawPlay(); },
    advance: function (dt) { st.sim.advance(dt); st.dirty = true; }
  };
})();
